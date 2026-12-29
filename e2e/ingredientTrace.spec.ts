import { type Page, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

import { confirmDialog, openDialog, openFromRow } from "./dialogs";
import { test } from "./sales";

const rowWith = (page: Page, text: string) =>
  page.getByRole("row").filter({ hasText: text });

test("traces a lot to its orders and closes an incident record", async ({
  page,
  salesStore: { name, orderNumber, slug },
}) => {
  test.slow();

  await page.goto(`/en/inventory/lot-trace?organization=${slug}`);
  await page.getByRole("switch", { name: "All stores" }).check();
  await expect(rowWith(page, name)).toContainText("Flour");
  await rowWith(page, name)
    .getByRole("button", { name: "Find orders that may have used it" })
    .click();
  await page.waitForURL(/\/lot-trace\/[^?]+/);
  await expect(rowWith(page, "Flour 200 g")).toContainText(orderNumber);

  await page.getByRole("button", { name: "Export" }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "CSV" }).click();
  const csv = await readFile(await (await downloaded).path(), "utf8");
  expect(csv).toContain(orderNumber);
  expect(csv).not.toContain("+886912345678");

  const created = await openDialog(page, "Create incident record");
  await created
    .getByRole("textbox", { name: "Reason for tracing" })
    .fill("Recalled");
  await confirmDialog(page, "Create incident record");
  await expect(page.getByText("This lot has 1 incident record")).toBeVisible();

  await page.getByRole("link", { name: "View incident records" }).click();
  await page.waitForURL(/\/inventory\/incidents/);
  const updated = await openFromRow(
    page,
    rowWith(page, "Recalled"),
    "Update incident record",
  );
  await updated.getByRole("switch", { name: "Close this record" }).check();
  await updated.getByRole("button", { name: "Confirm" }).click();
  await expect(updated.getByText("Action taken is required.")).toBeVisible();
  await updated
    .getByRole("textbox", { name: "Action taken" })
    .fill("Returned to supplier");
  await confirmDialog(page, "Update incident record");
  await expect(rowWith(page, "Returned to supplier")).toContainText("Closed");
});

test("finds the lots an order may have used", async ({
  page,
  salesStore: { orderNumber, slug },
}) => {
  test.slow();

  await page.goto(`/en/orders/list?organization=${slug}`);
  const order = await openFromRow(
    page,
    rowWith(page, orderNumber),
    "View order details",
  );
  await order
    .getByRole("button", { name: "Find lots that may have been used" })
    .click();
  await expect(order.getByText("200 g", { exact: true })).toBeVisible();

  await order.getByRole("link", { name: "Flour" }).click();
  await page.waitForURL(/\/lot-trace\/[^?]+/);
  await expect(order).toBeHidden();
  await expect(rowWith(page, "Flour 200 g")).toContainText(orderNumber);
});
