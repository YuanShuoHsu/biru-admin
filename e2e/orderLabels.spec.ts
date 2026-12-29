import { expect, test } from "@playwright/test";

import { storageStateOf } from "./auth";
import { API_URL } from "./catalogItems";
import { openFromRow } from "./dialogs";
import { createCashOrder, moveOrderTo } from "./orders";
import { pollLabelPrinter } from "./printer";

const PRINTER_URL = `${API_URL}/api/organizations/e2e-store/label-printer`;

test.use({ storageState: storageStateOf("OWNER") });

test("prints a label for every takeout item, reprints one and tells when the paper runs out", async ({
  page,
  playwright,
}) => {
  const headers = { origin: "http://localhost:3002" };
  const registered = await page.request.put(PRINTER_URL, { headers });
  expect(registered.ok(), await registered.text()).toBe(true);
  const credentials = (await registered.json()) as {
    password: string;
    username: string;
  };
  // 門市與其他測試共用，別人的訂單也會排進來
  const printAll = async () => {
    for (;;) {
      const print = await pollLabelPrinter(credentials);
      if (!print) return;
      await print();
    }
  };

  try {
    await printAll();
    const customerName = `E2E ${crypto.randomUUID().slice(0, 8)}`;
    const { id } = await createCashOrder(playwright, customerName);
    await moveOrderTo(playwright, id, "OrderProcessing");
    await printAll();

    await page.goto(
      `/en/orders/list?${new URLSearchParams({ quickFilterValue: customerName })}`,
    );
    const detail = await openFromRow(
      page,
      page.getByRole("row").filter({ hasText: customerName }),
      "View order details",
    );
    await expect(detail.getByText("1/2 Cookie")).toBeVisible();
    await expect(detail.getByText("Printed", { exact: true })).toHaveCount(2);

    await detail
      .getByRole("button", { exact: true, name: "Reprint" })
      .first()
      .click();
    await expect(
      page.getByText("Sent the labels to the label printer"),
    ).toBeVisible();
    await expect(detail.getByText("Waiting for printer")).toHaveCount(1);
    await printAll();
    await expect(detail.getByText("Printed", { exact: true })).toHaveCount(2, {
      timeout: 20_000,
    });

    await pollLabelPrinter(credentials, "410%20Out%20of%20paper");
    await page.reload();
    await expect(page.getByText("Label printer out of paper")).toBeVisible();
  } finally {
    await page.request.delete(PRINTER_URL, { headers });
  }
});
