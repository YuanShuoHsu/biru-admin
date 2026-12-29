import { type APIRequestContext, type Page, expect } from "@playwright/test";
import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { readFile } from "node:fs/promises";

import { API_URL, getJson } from "./catalogItems";
import { confirmDialog, fillDate, openDialog, openFromRow } from "./dialogs";
import {
  createIngredient,
  createPurchaseOrder,
  createSupplier,
  ingredientNamed,
} from "./ingredients";
import { test } from "./stores";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const storeNow = () => dayjs().tz("Asia/Taipei");

const invoicePeriod = () => {
  const now = storeNow();

  return now.subtract(now.month() % 2, "month").format("YYYY-MM");
};

const receiveFrom = async (
  request: APIRequestContext,
  slug: string,
  supplierId: string,
  ingredientId: string,
  packages: string,
) => {
  const received = await request.post(
    `${API_URL}/api/organizations/${slug}/inventory/receipts`,
    { data: { items: [{ ingredientId, packages }], supplierId } },
  );
  expect(received.ok(), await received.text()).toBe(true);
};

const openTab = (page: Page, tab: string, slug: string) =>
  page.goto(`/en/inventory/${tab}?organization=${slug}`);

test("orders from a supplier and receives it in two deliveries", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  test.slow();

  await createIngredient(storeAdmin, slug, "Milk", { inventoryLevel: "0" });
  const stock = async () =>
    Number((await ingredientNamed(storeAdmin, slug, "Milk"))?.inventoryLevel);

  await openTab(page, "suppliers", slug);
  const supplier = await openDialog(page, "Create supplier");
  await supplier.getByRole("textbox", { name: "Supplier name" }).fill("Dairy");
  await supplier.getByRole("combobox", { name: "Ingredients" }).fill("Milk");
  await page.getByRole("option", { name: "Milk" }).click();
  await page.keyboard.press("Escape");
  await confirmDialog(page, "Create supplier");
  await expect(page.getByText("Supplier created")).toBeVisible();

  await openTab(page, "purchase-orders", slug);
  const order = await openDialog(page, "New purchase order");
  await order.getByRole("combobox", { name: "Supplier" }).fill("Dairy");
  await page.getByRole("option", { name: "Dairy" }).click();
  await order.getByRole("combobox", { name: "Ingredient name" }).click();
  await page.getByRole("option", { name: /^Milk/ }).click();
  await order.getByRole("textbox", { name: "Packages ordered" }).fill("3");
  await confirmDialog(page, "New purchase order");
  await expect(page.getByText("Draft purchase order created")).toBeVisible();

  // 建立後直接開啟這張採購單
  await page.waitForURL(/\/purchase-orders\/[^?]+/);
  const statusIs = (status: string) =>
    expect(page.getByText(status, { exact: true }).first()).toBeVisible();
  await statusIs("Draft");

  await openDialog(page, "Send purchase order");
  await confirmDialog(page, "Send purchase order");
  await statusIs("Ordered");

  const receive = async (expected: string, amount: string) => {
    const dialog = await openDialog(page, "Receive delivery");
    const received = dialog.getByRole("textbox", { name: "Quantity received" });
    await expect(received).toHaveValue(expected);
    await received.fill(amount);
    await confirmDialog(page, "Receive delivery");
    await expect(page.getByText("Delivery received").first()).toBeVisible();
  };
  await receive("3", "1");
  await statusIs("Partially received");
  await expect.poll(stock).toBe(1000);
  await receive("2", "2");
  await statusIs("Received");
  await expect.poll(stock).toBe(3000);
  await expect(
    page.getByRole("button", { name: "Receive delivery" }),
  ).toHaveCount(0);

  const { total } = await getJson<{ total: number }>(
    storeAdmin,
    `${API_URL}/api/organizations/${slug}/inventory/receipts`,
  );
  expect(total).toBe(2);
});

test("receives a delivery without an order and updates the price", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  await createIngredient(storeAdmin, slug, "Flour", { inventoryLevel: "500" });
  await openTab(page, "receipts", slug);

  const dialog = await openDialog(page, "Receive delivery");
  await dialog.getByRole("combobox", { name: "Ingredient" }).fill("Flour");
  await page.getByRole("option", { name: "Flour" }).click();
  await dialog.getByRole("textbox", { name: "Quantity received" }).fill("2");
  await dialog
    .getByRole("textbox", { name: "Delivered package price" })
    .fill("130");
  await dialog
    .getByRole("textbox", { name: "Supplier lot number" })
    .fill("L-001");
  await confirmDialog(page, "Receive delivery");
  await expect(page.getByText("Delivery received")).toBeVisible();

  expect(await ingredientNamed(storeAdmin, slug, "Flour")).toMatchObject({
    inventoryLevel: "2500.000",
    price: "130.00",
  });
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByLabel("View details").click();
  await page.waitForURL(/\/receipts\/[^/?]+/);
  await expect(
    page.getByRole("row").filter({ hasText: "Flour" }),
  ).toContainText("L-001");
});

test("suggests ingredients that ran low when receiving from a supplier", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const low = await createIngredient(storeAdmin, slug, "Low", {
    inventoryLevel: "100",
    lowStockThreshold: "500",
  });
  const enough = await createIngredient(storeAdmin, slug, "Enough", {
    lowStockThreshold: "500",
  });
  await createSupplier(storeAdmin, slug, "Dairy", [low.id, enough.id]);
  await openTab(page, "receipts", slug);

  const dialog = await openDialog(page, "Receive delivery");
  await dialog.getByRole("combobox", { name: "Supplier" }).fill("Dairy");
  await page.getByRole("option", { name: "Dairy" }).click();
  await dialog
    .getByRole("button", { name: "Add 1 low stock ingredient" })
    .click();
  await expect(
    dialog.getByRole("combobox", { name: "Ingredient" }),
  ).toHaveValue("Low");
  await dialog.getByRole("textbox", { name: "Quantity received" }).fill("1");
  await confirmDialog(page, "Receive delivery");
  await expect(page.getByText("Delivery received")).toBeVisible();

  expect(await ingredientNamed(storeAdmin, slug, "Low")).toMatchObject({
    inventoryLevel: "1100.000",
  });
});

test("cancels, closes and deletes purchase orders and downloads the PDF", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  test.slow();

  const milk = await createIngredient(storeAdmin, slug, "Milk");
  const supplier = await createSupplier(storeAdmin, slug, "Dairy", [milk.id]);
  const ordersUrl = `${API_URL}/api/organizations/${slug}/inventory/purchase-orders`;
  const openOrder = async () => {
    const { id } = await createPurchaseOrder(
      storeAdmin,
      slug,
      supplier.id,
      milk.id,
      "3",
    );
    await page.goto(`/en/inventory/purchase-orders/${id}?organization=${slug}`);

    return id;
  };
  const statusOf = async (id: string) =>
    (await getJson<{ status: string }>(storeAdmin, `${ordersUrl}/${id}`))
      .status;
  const act = async (title: string, message: string) => {
    await openDialog(page, title);
    await confirmDialog(page, title);
    await expect(page.getByText(message)).toBeVisible();
  };

  const deleted = await openOrder();
  await test.step("download the draft as a PDF", async () => {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download PDF" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/Dairy.*\.pdf$/);
    const pdf = await readFile(await download.path());
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  });

  await test.step("delete a draft", async () => {
    await act("Delete purchase order", "Purchase order deleted");
    await page.waitForURL(/\/purchase-orders\?/);
    expect((await storeAdmin.get(`${ordersUrl}/${deleted}`)).status()).toBe(
      404,
    );
  });

  await test.step("cancel an order that was sent", async () => {
    const id = await openOrder();
    await act("Send purchase order", "Order placed");
    await expect(
      page.getByRole("button", { name: "Delete purchase order" }),
    ).toHaveCount(0);
    await act("Cancel purchase order", "Purchase order cancelled");
    expect(await statusOf(id)).toBe("cancelled");
    await expect(
      page.getByRole("button", { name: "Receive delivery" }),
    ).toHaveCount(0);
  });

  await test.step("close an order the supplier will not finish", async () => {
    const id = await openOrder();
    await act("Send purchase order", "Order placed");
    const dialog = await openDialog(page, "Receive delivery");
    await dialog.getByRole("textbox", { name: "Quantity received" }).fill("1");
    await confirmDialog(page, "Receive delivery");
    await expect(
      page.getByRole("button", { name: "Cancel purchase order" }),
    ).toHaveCount(0);
    await act("Close purchase order", "Purchase order closed");
    expect(await statusOf(id)).toBe("received");
  });
});

test("deletes suppliers one at a time and together", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  for (const name of ["Alone", "First", "Second", "Kept"])
    await createSupplier(storeAdmin, slug, name);
  await openTab(page, "suppliers", slug);
  const rowWith = (name: string) =>
    page.getByRole("row").filter({ hasText: name });

  await openFromRow(page, rowWith("Alone"), "Delete supplier");
  await confirmDialog(page, "Delete supplier");
  await expect(page.getByText("Supplier deleted")).toBeVisible();
  await expect(rowWith("Alone")).toHaveCount(0);

  await page.getByRole("button", { name: "Batch Delete Suppliers" }).click();
  for (const name of ["First", "Second"])
    await rowWith(name).getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Delete Selected Suppliers (2)" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm" })
    .click();
  await expect(page.getByText("Deleted 2 suppliers")).toBeVisible();
  await expect(rowWith("Kept")).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(2);
});

test("records a monthly supplier bill, pays it and lists its input invoice", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  test.slow();

  const milk = await createIngredient(storeAdmin, slug, "Milk");
  const supplier = await createSupplier(storeAdmin, slug, "Dairy", [milk.id]);
  for (const packages of ["1", "2"])
    await receiveFrom(storeAdmin, slug, supplier.id, milk.id, packages);

  await test.step("set the payment terms", async () => {
    await openTab(page, "suppliers", slug);
    const dialog = await openFromRow(
      page,
      page.getByRole("row").filter({ hasText: "Dairy" }),
      "Edit supplier",
    );
    await dialog
      .getByRole("checkbox", { name: "Issues uniform invoices to the store" })
      .check();
    await dialog
      .getByRole("textbox", { name: "Business ID number" })
      .fill("04595257");
    await dialog.getByRole("combobox", { name: "Payment terms" }).click();
    await page.getByRole("option", { name: "End of month" }).click();
    await dialog.getByRole("textbox", { name: "Payment days" }).fill("30");
    await confirmDialog(page, "Edit supplier");
    await expect(page.getByText("End of month + 30 days")).toBeVisible();
  });

  await openTab(page, "supplier-bills", slug);
  const amounts = (row: string) =>
    page.getByRole("row").filter({ hasText: row });

  await test.step("record one bill for both deliveries", async () => {
    const dialog = await openFromRow(page, amounts("Dairy"), "Record bill");
    await dialog
      .getByRole("button", { name: "Select all 2 deliveries" })
      .click();
    await dialog
      .getByRole("textbox", { name: "Total including tax" })
      .fill("315");
    await dialog.getByRole("textbox", { name: "Tax", exact: true }).fill("15");
    await expect(dialog.getByRole("alert")).toContainText("TWD 15");
    await confirmDialog(page, "Record bill");
    await expect(page.getByText("Bill recorded")).toBeVisible();
    await expect(amounts("Invoice not received")).toContainText("Unpaid");
  });

  await test.step("add the invoice when it arrives", async () => {
    const dialog = await openFromRow(
      page,
      amounts("Invoice not received"),
      "Edit bill",
    );
    await dialog
      .getByRole("textbox", { name: "Invoice number" })
      .fill("ab-12345678");
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(dialog.getByText("Enter the invoice date.")).toBeVisible();
    await fillDate(page, dialog, "Invoice date", storeNow().format("MMDDYYYY"));
    await confirmDialog(page, "Edit bill");
    await expect(amounts("AB12345678")).toBeVisible();
  });

  await test.step("pay it", async () => {
    await openFromRow(page, amounts("AB12345678"), "Mark as paid");
    await confirmDialog(page, "Mark as paid");
    await amounts("AB12345678").hover();
    await page.mouse.wheel(3000, 0);
    await expect(
      page.getByRole("gridcell", { name: "Bank transfer" }),
    ).toBeVisible();
  });

  await test.step("see it in the input invoices of the period", async () => {
    await page.goto(
      `/en/reports?organization=${slug}&tab=inputInvoices&period=${invoicePeriod()}`,
    );
    await expect(amounts("AB12345678")).toContainText("04595257");
    await expect(
      page.getByText("No deliveries are missing an invoice"),
    ).toBeVisible();
  });
});
