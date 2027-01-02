import { type Page, expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

import { storageStateOf } from "./auth";
import { confirmDialog } from "./dialogs";
import { createCashOrder, moveOrderTo } from "./orders";
import { joinsMenuSocket } from "./pages";

const BOARD_PATH = "/en/orders/board";

test.use({ storageState: storageStateOf("MEMBER") });

const newCustomerName = () => `E2E ${crypto.randomUUID().slice(0, 8)}`;

const orderCard = (page: Page, customerName: string) =>
  page.getByRole("listitem").filter({ hasText: customerName });

// 移動後看板重抓前勾到的還是舊欄位，換欄後勾選就失效，所以重勾到按鈕能按為止
const openTransfer = async (
  page: Page,
  customerNames: string[],
  action: string,
) => {
  const button = page.getByRole("button", { name: action, exact: true });
  await expect(async () => {
    for (const customerName of customerNames)
      await orderCard(page, customerName)
        .getByRole("checkbox")
        .check({ timeout: 1_000 });
    await expect(button).toBeEnabled({ timeout: 1_000 });
  }).toPass();
  await button.click();

  return page.getByRole("dialog", { name: action });
};

const transfer = async (
  page: Page,
  customerNames: string[],
  action: string,
) => {
  await openTransfer(page, customerNames, action);
  await confirmDialog(page, action);
};

// hydration 前的點擊不會有反應，所以重點到對話框出現為止；較少用的操作收在「更多」
const openAction = async (page: Page, customerName: string, action: string) => {
  const dialog = page.getByRole("dialog", { name: action });
  const card = orderCard(page, customerName);
  const button = card.getByRole("button", { name: action, exact: true });
  const item = page.getByRole("menuitem", { name: action, exact: true });
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      if (await button.isVisible()) await button.click({ timeout: 1_000 });
      else {
        if (!(await item.isVisible()))
          await card
            .getByRole("button", { name: "More", exact: true })
            .click({ timeout: 1_000 });
        await item.click({ timeout: 1_000 });
      }
    }
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();

  return dialog;
};

// 看板只有製作流程的四欄，結果以訂單清單上的狀態為準
const expectListedAs = async (
  page: Page,
  customerName: string,
  status: string,
) => {
  await page.goto(
    `/en/orders/list?${new URLSearchParams({ quickFilterValue: customerName })}`,
  );
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: customerName })
      .getByRole("gridcell", { name: status, exact: true }),
  ).toBeVisible();
};

const refund = async (
  page: Page,
  customerName: string,
  { amount, quantity }: { amount: string; quantity: string },
) => {
  const dialog = await openAction(page, customerName, "Refund");
  await dialog.getByRole("combobox", { name: "Cookie" }).click();
  await page.getByRole("option", { name: quantity, exact: true }).click();
  await expect(dialog.getByText(amount, { exact: true })).toBeVisible();
  await dialog.getByRole("combobox", { name: "Refund reason" }).click();
  await page.getByRole("option", { name: "Out of stock" }).click();
  await dialog
    .getByRole("checkbox", {
      name: "The customer agreed to void this invoice or issue a credit note",
    })
    .check();
  await confirmDialog(page, "Refund");
};

test("collects a cash order and hands it over", async ({
  page,
  playwright,
}) => {
  const customerName = newCustomerName();
  const { orderNumber } = await createCashOrder(playwright, customerName);
  await page.goto(BOARD_PATH);
  await expect(
    orderCard(page, customerName).getByText("Cash due NT$100"),
  ).toBeVisible();

  const dialog = await openTransfer(page, [customerName], "Set to Preparing");
  await expect(
    dialog.getByText(
      "Make sure you have received the cash first: NT$100 in total.",
    ),
  ).toBeVisible();
  await confirmDialog(page, "Set to Preparing");
  await expect(
    page.getByText(`Order ${orderNumber} updated to "Preparing"`),
  ).toBeVisible();

  await expect(orderCard(page, customerName)).toContainText("Cookie × 2");
  for (const { action, status } of [
    { action: "Ready", status: "Ready for pickup" },
    { action: "Handed over", status: "Completed" },
  ]) {
    await orderCard(page, customerName)
      .getByRole("button", { name: action, exact: true })
      .click();
    await expect(
      page.getByText(`Order ${orderNumber} updated to "${status}"`),
    ).toBeVisible();
  }

  await expectListedAs(page, customerName, "Completed");
});

test("takes back an order that was marked ready by mistake", async ({
  page,
  playwright,
}) => {
  const customerName = newCustomerName();
  const { id } = await createCashOrder(playwright, customerName);
  await moveOrderTo(playwright, id, "OrderProcessing");
  await moveOrderTo(playwright, id, "OrderPickupAvailable");
  await page.goto(BOARD_PATH);

  await transfer(page, [customerName], "Back to Preparing");

  await expectListedAs(page, customerName, "Preparing");
});

test("takes back a cash payment that was collected by mistake", async ({
  page,
  playwright,
}) => {
  const customerName = newCustomerName();
  const { id } = await createCashOrder(playwright, customerName);
  await moveOrderTo(playwright, id, "OrderProcessing");
  await page.goto(BOARD_PATH);

  await transfer(page, [customerName], "Back to Payment due");
  await expect(
    orderCard(page, customerName).getByText("Cash due NT$100"),
  ).toBeVisible();

  await expectListedAs(page, customerName, "Payment due");
});

test("moves several orders at once", async ({ page, playwright }) => {
  const customerNames = [newCustomerName(), newCustomerName()];
  for (const customerName of customerNames)
    await createCashOrder(playwright, customerName);
  await page.goto(BOARD_PATH);

  await transfer(page, customerNames, "Set to Preparing");

  for (const customerName of customerNames)
    await expectListedAs(page, customerName, "Preparing");
});

test("cancels an unpaid order", async ({ page, playwright }) => {
  const customerName = newCustomerName();
  await createCashOrder(playwright, customerName);
  await page.goto(BOARD_PATH);

  await openAction(page, customerName, "Cancel order");
  await confirmDialog(page, "Cancel order");
  await expect(orderCard(page, customerName)).toHaveCount(0);

  await expectListedAs(page, customerName, "Cancelled");
});

test("refunds one item first and the rest later", async ({
  page,
  playwright,
}) => {
  const customerName = newCustomerName();
  const { id, orderNumber } = await createCashOrder(playwright, customerName);
  await moveOrderTo(playwright, id, "OrderProcessing");
  await page.goto(BOARD_PATH);

  await refund(page, customerName, { amount: "NT$50", quantity: "1" });
  await expect(
    page.getByText(
      `Refund recorded for order ${orderNumber}. Hand back NT$50 in cash.`,
    ),
  ).toBeVisible();
  const detail = await openAction(page, customerName, "View order details");
  await expect(detail.getByText("Partial refund")).toBeVisible();
  await expectListedAs(page, customerName, "Preparing");
  // 畫面外的欄位要捲過去才會出現
  await page.getByRole("gridcell", { name: customerName }).click();
  await page.keyboard.press("End");
  await expect(
    page.getByRole("gridcell", { name: "NT$50", exact: true }),
  ).toBeVisible();

  await page.goto(BOARD_PATH);
  await refund(page, customerName, { amount: "NT$50", quantity: "1" });
  await expect(orderCard(page, customerName)).toHaveCount(0);

  await expectListedAs(page, customerName, "Refunded");
});

test("corrects the customer's name and note", async ({ page, playwright }) => {
  const customerName = newCustomerName();
  const renamed = `${customerName} renamed`;
  await createCashOrder(playwright, customerName);
  await page.goto(BOARD_PATH);

  const dialog = await openAction(
    page,
    customerName,
    "Edit customer information",
  );
  await dialog.getByRole("textbox", { name: "Name" }).fill(renamed);
  await dialog.getByRole("textbox", { name: /^Notes/ }).fill("less ice");
  await confirmDialog(page, "Edit customer information");

  const detail = await openAction(page, renamed, "View order details");
  await expect(detail.getByText("less ice")).toBeVisible();
});

test("shows a new order on the board without a reload", async ({
  page,
  playwright,
}) => {
  const joined = joinsMenuSocket(page);
  await page.goto(BOARD_PATH);
  await joined();

  const customerName = newCustomerName();
  await createCashOrder(playwright, customerName);

  await expect(orderCard(page, customerName)).toBeVisible();
});

test.describe("in the order list", () => {
  test.use({ storageState: storageStateOf("OWNER") });

  const openList = (page: Page, customerName: string) =>
    page.goto(
      `/en/orders/list?${new URLSearchParams({ quickFilterValue: customerName })}`,
    );

  test("shows the items, customer, payment and refunds of an order", async ({
    page,
    playwright,
  }) => {
    test.slow();

    const customerName = newCustomerName();
    const { id, orderNumber } = await createCashOrder(playwright, customerName);
    await moveOrderTo(playwright, id, "OrderProcessing");
    await page.goto(BOARD_PATH);
    await refund(page, customerName, { amount: "NT$50", quantity: "1" });

    await openList(page, customerName);
    const dialog = page.getByRole("dialog", { name: "View order details" });
    await expect(async () => {
      if (!(await dialog.isVisible()))
        await page
          .getByRole("row")
          .filter({ hasText: customerName })
          .getByLabel("View order details", { exact: true })
          .click({ timeout: 1_000 });
      await expect(dialog).toBeVisible({ timeout: 1_000 });
    }).toPass();

    for (const text of [customerName, "+886912345678", orderNumber])
      await expect(
        dialog.getByText(text, { exact: true }).first(),
      ).toBeVisible();
    await expect(dialog.getByText(/^Cookie . 2$/)).toBeVisible();
    await expect(dialog.getByText("NT$100", { exact: true })).toHaveCount(2);
    await expect(dialog.getByText(/Out of stock/)).toBeVisible();
    await expect(dialog.getByText(/NT\$50/).first()).toBeVisible();
  });

  test("puts the order number first and labels the row actions on a phone", async ({
    page,
    playwright,
  }) => {
    const customerName = newCustomerName();
    const { orderNumber } = await createCashOrder(playwright, customerName);

    await page.setViewportSize({ height: 844, width: 390 });
    await openList(page, customerName);
    const row = page.getByRole("row").filter({ hasText: customerName });
    await expect(row.getByRole("gridcell").first()).toHaveText(orderNumber);

    const action = page.getByRole("button", {
      name: "Edit customer information",
      exact: true,
    });
    await expect(async () => {
      if (!(await action.isVisible()))
        await row
          .getByRole("button", { name: "More", exact: true })
          .click({ timeout: 1_000 });
      await expect(action).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await action.click();

    await expect(
      page.getByRole("dialog", { name: "Edit customer information" }),
    ).toBeVisible();
    await expect(action).toBeHidden();
  });

  test("records who changed an order and exports the filtered orders as CSV", async ({
    page,
    playwright,
  }) => {
    test.slow();

    const customerName = newCustomerName();
    const { id, orderNumber } = await createCashOrder(playwright, customerName);
    await createCashOrder(playwright, newCustomerName());
    await moveOrderTo(playwright, id, "OrderProcessing");

    await page.goto(`/en/orders/list/${id}/audit-logs`);
    await expect(
      page.getByRole("gridcell", { exact: true, name: "Updated" }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("gridcell").filter({ hasText: "Preparing" }).first(),
    ).toBeVisible();

    await openList(page, customerName);
    await expect(
      page.getByRole("row").filter({ hasText: customerName }),
    ).toBeVisible();
    const csv = page.getByRole("menuitem", { name: "Download as CSV" });
    await expect(async () => {
      if (!(await csv.isVisible()))
        await page
          .getByRole("button", { name: "Export", exact: true })
          .click({ timeout: 1_000 });
      await expect(csv).toBeVisible({ timeout: 1_000 });
    }).toPass();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      csv.click(),
    ]);
    const lines = (await readFile(await download.path(), "utf8"))
      .trim()
      .split(/\r?\n/);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain(orderNumber);
    expect(lines[1]).toContain(customerName);
  });

  test("searches, sorts and filters the orders", async ({
    page,
    playwright,
  }) => {
    test.slow();

    const customerName = newCustomerName();
    const first = await createCashOrder(playwright, customerName);
    const second = await createCashOrder(playwright, customerName);
    await moveOrderTo(playwright, second.id, "OrderProcessing");

    await page.goto("/en/orders/list");
    const rows = page.getByRole("row").filter({ hasText: customerName });
    const search = page.getByPlaceholder("Please enter your search keywords");
    await expect(async () => {
      if (!(await search.isVisible()))
        await page
          .getByRole("button", { exact: true, name: "Search" })
          .click({ timeout: 1_000 });
      await search.fill(customerName, { timeout: 1_000 });
      await expect(page).toHaveURL(/quickFilterValue=E2E/, { timeout: 3_000 });
    }).toPass();

    const listed = rows.locator('[data-field="orderNumber"]');
    await expect(listed).toHaveCount(2);

    const header = page.getByRole("columnheader", { name: "Pickup number" });
    for (const orderNumbers of [
      [first.orderNumber, second.orderNumber],
      [second.orderNumber, first.orderNumber],
    ]) {
      await header.click();
      await expect(listed).toHaveText(orderNumbers);
    }

    await page.getByRole("button", { exact: true, name: "Filters" }).click();
    await page.getByRole("combobox", { name: "Column" }).click();
    await page
      .getByRole("option", { exact: true, name: "Order status" })
      .click();
    await page.getByRole("combobox", { name: "Value" }).click();
    await page.getByRole("option", { exact: true, name: "Preparing" }).click();
    await expect(listed).toHaveText([second.orderNumber]);
  });
});
