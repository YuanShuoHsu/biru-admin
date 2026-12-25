import { expect } from "@playwright/test";

import type {
  CashDevice,
  CashDeviceEventListResponse,
} from "@/types/cashDevices";

import { API_URL, getJson } from "./catalogItems";
import { confirmDialog, openRowDialog, rowOf } from "./dialogs";
import { test } from "./stores";

test("adds, edits and deletes a cash device", async ({ page, store }) => {
  await page.goto(`/en/cash-devices?organization=${store.slug}`);
  const dialog = page.getByRole("dialog", { name: "Add Device" });
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await page
        .getByRole("button", { name: "Add Device" })
        .click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await dialog.getByRole("textbox", { name: "Device Name" }).fill("Counter");
  await dialog.getByRole("textbox", { name: "Vendor" }).fill("Glory");
  await dialog.getByRole("textbox", { name: "Model" }).fill("CI-10X");
  await confirmDialog(page, "Add Device");
  await expect(rowOf(page, "Counter")).toContainText("Active");

  const editing = await openRowDialog(page, "Counter", "Edit Device");
  await editing.getByRole("textbox", { name: "Device Name" }).fill("Door");
  await editing.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: "Inactive", exact: true }).click();
  await confirmDialog(page, "Edit Device");
  await expect(rowOf(page, "Door")).toContainText("Inactive");
  await expect(rowOf(page, "Door")).toContainText("Glory");

  // 停用的機台不能登記補幣或收鈔
  await rowOf(page, "Door")
    .getByRole("button", { name: "Device Events" })
    .click();
  await expect(page.getByText(/^This cash device is inactive/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Refill" })).toHaveCount(0);

  await page.goto(`/en/cash-devices?organization=${store.slug}`);
  await openRowDialog(page, "Door", "Delete Device");
  await confirmDialog(page, "Delete Device");
  await expect(rowOf(page, "Door")).toHaveCount(0);
});

test("records a refill and a collection that comes up short", async ({
  page,
  store,
  storeAdmin,
}) => {
  const devicesUrl = `${API_URL}/api/organizations/${store.slug}/cash-devices`;
  const created = await storeAdmin.post(devicesUrl, {
    data: { model: null, name: "Counter", status: "active", vendor: null },
  });
  expect(created.ok(), await created.text()).toBe(true);
  const { id } = (await created.json()) as CashDevice;

  await page.goto(`/en/cash-devices/${id}?organization=${store.slug}`);

  await test.step("refill", async () => {
    const dialog = page.getByRole("dialog", { name: "Refill" });
    await expect(async () => {
      if (!(await dialog.isVisible()))
        await page
          .getByRole("button", { name: "Refill" })
          .click({ timeout: 1_000 });
      await expect(dialog).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await dialog
      .getByRole("textbox", { name: "TWD 100", exact: true })
      .fill("5");
    await dialog
      .getByRole("textbox", { name: "TWD 50", exact: true })
      .fill("2");
    await expect(dialog.getByText("Refill amount: TWD 600")).toBeVisible();
    await confirmDialog(page, "Refill");
    await expect(
      page.getByRole("row").filter({ hasText: "Refill" }),
    ).toContainText("600");
  });

  await test.step("collection", async () => {
    await page.getByRole("button", { name: "Collect Cash" }).click();
    const dialog = page.getByRole("dialog", { name: "Collect Cash" });
    await dialog.getByRole("textbox", { name: "Reported Amount" }).fill("1200");
    await dialog
      .getByRole("textbox", { name: "Deposited Amount" })
      .fill("1150");
    await expect(
      dialog.getByText("Deposited minus reported: TWD -50"),
    ).toBeVisible();
    await dialog.getByRole("textbox", { name: "Note" }).fill("E2E short");
    await confirmDialog(page, "Collect Cash");
    await expect(
      page.getByText("Collection recorded. Deposited minus reported: TWD -50"),
    ).toBeVisible();
  });

  await test.step("the change history shows the refill amount", async () => {
    await page.goto(
      `/en/audit-logs?${new URLSearchParams({
        filterField: "organizationId",
        filterOperator: "is",
        filterValue: store.id,
      })}`,
    );
    const updates = page
      .getByRole("row")
      .filter({ has: page.getByRole("gridcell", { name: "Updated" }) });
    await updates.first().getByRole("gridcell").first().click();
    await page.keyboard.press("End");
    const refill = page
      .getByRole("gridcell")
      .filter({ has: page.getByText("Refill", { exact: true }) });
    await expect(refill.getByText("Amount", { exact: true })).toBeVisible();
    await expect(refill.getByText("Refund amount")).toHaveCount(0);
  });

  const { data } = await getJson<CashDeviceEventListResponse>(
    page.request,
    `${devicesUrl}/${id}/events`,
  );
  expect(data).toHaveLength(2);
  expect(data).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        amount: "600.00",
        denominations: { "50": 2, "100": 5 },
        type: "refill",
      }),
      expect.objectContaining({
        depositedAmount: "1150.00",
        difference: "-50.00",
        note: "E2E short",
        reportedAmount: "1200.00",
        type: "collection",
      }),
    ]),
  );

  await test.step("a device with records can't be deleted", async () => {
    await page.goto(`/en/cash-devices?organization=${store.slug}`);
    await expect(rowOf(page, "Counter")).toBeVisible();
    await expect(
      rowOf(page, "Counter").getByRole("button", { name: "Delete Device" }),
    ).toHaveCount(0);
  });
});
