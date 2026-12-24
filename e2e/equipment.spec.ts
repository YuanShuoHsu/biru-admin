import { expect, test } from "@playwright/test";

import type { Equipment, EquipmentMaintenanceTask } from "@/types/equipment";

import { storageStateOf } from "./auth";
import { API_URL } from "./catalogItems";
import { confirmDialog, openDialog, openFromRow, rowOf } from "./dialogs";
import { json } from "./staff";
import { test as storeTest } from "./stores";

test("keeps a date typed after a rejected save", async ({ browser }) => {
  const context = await browser.newContext({
    storageState: storageStateOf("OWNER"),
  });
  const page = await context.newPage();
  await page.goto("/en/equipment");
  const dialog = page.getByRole("dialog", { name: "Add Equipment" });
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await page
        .getByRole("button", { exact: true, name: "Add Equipment" })
        .click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();

  const name = dialog.getByRole("textbox", { name: "Equipment Name" });
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(name).toHaveAttribute("aria-invalid", "true");

  const purchased = dialog.getByRole("group", { name: "Purchase Date" });
  await purchased.getByRole("spinbutton", { name: "Month" }).click();
  await page.keyboard.type("01022020");
  await expect(purchased).toHaveText(/01.*02.*2020/);
  await context.close();
});

storeTest(
  "adds equipment with a task, records the maintenance and undoes it",
  async ({ page, store: { slug } }) => {
    await page.goto(`/en/equipment?organization=${slug}`);
    const created = await openDialog(page, "Add Equipment");
    await created
      .getByRole("textbox", { name: "Equipment Name" })
      .fill("Grinder");
    await created.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByText("Equipment added")).toBeVisible();
    const row = rowOf(page, "Grinder");

    await storeTest.step("search", async () => {
      const search = (quickFilterValue: string) =>
        page.goto(
          `/en/equipment?${new URLSearchParams({ organization: slug, quickFilterValue })}`,
        );
      await search("oven");
      await expect(page.getByText("No rows.")).toBeVisible();
      await search("grind");
      await expect(row).toBeVisible();
    });

    await storeTest.step("maintenance task", async () => {
      const dialog = await openFromRow(
        page,
        row,
        "Maintenance Tasks",
        "Maintenance Tasks for Grinder",
      );
      await dialog
        .getByRole("textbox", { name: "Task Name" })
        .fill("Clean the burrs");
      await dialog
        .getByRole("textbox", { name: "Every how many days" })
        .fill("7");
      await dialog
        .getByRole("button", { name: "Add Maintenance Task" })
        .click();
      await expect(page.getByText("Maintenance task added")).toBeVisible();
      await expect(dialog.getByText(/^Every 7 days/)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });

    const openLog = () =>
      openFromRow(page, row, "Maintenance Log", "Maintenance Log for Grinder");
    await storeTest.step("record it as done", async () => {
      const dialog = await openLog();
      await dialog.getByRole("textbox", { name: "Note" }).fill("New burrs");
      await dialog
        .getByRole("button", { name: "Complete Maintenance" })
        .click();
      await expect(
        page.getByText("Maintenance recorded for Clean the burrs"),
      ).toBeVisible();
      await expect(dialog).toBeHidden();
    });

    await storeTest.step("delete the record", async () => {
      const dialog = await openLog();
      await expect(dialog.getByText(/New burrs/)).toBeVisible();
      await dialog
        .getByRole("button", { name: "Delete Maintenance Record" })
        .click();
      await dialog.getByRole("button", { exact: true, name: "Delete" }).click();
      await expect(page.getByText("Maintenance record deleted")).toBeVisible();
      await expect(
        dialog.getByText("No maintenance records yet"),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });

    const edited = await openFromRow(page, row, "Edit Equipment");
    await edited.getByRole("textbox", { name: "Brand" }).fill("Mazzer");
    await edited.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByText("Equipment updated")).toBeVisible();
    await openFromRow(page, row, "Delete Equipment");
    await confirmDialog(page, "Delete Equipment");
    await expect(page.getByText("Equipment deleted")).toBeVisible();
    await expect(row).toHaveCount(0);
  },
);

storeTest(
  "keeps what someone else changed while equipment was being edited",
  async ({ page, store: { slug }, storeAdmin }) => {
    const url = `${API_URL}/api/organizations/${slug}/equipment`;
    const { id } = await json<Equipment>(
      await storeAdmin.post(url, { data: { model: "E1", name: "Grinder" } }),
    );
    const task = await json<EquipmentMaintenanceTask>(
      await storeAdmin.post(`${url}/${id}/tasks`, {
        data: { intervalDays: 30, name: "Clean" },
      }),
    );
    const saved = () =>
      page.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/equipment/"),
      );
    await page.goto(`/en/equipment?organization=${slug}`);
    const row = rowOf(page, "Grinder");

    await storeTest.step("equipment", async () => {
      const dialog = await openFromRow(page, row, "Edit Equipment");
      await json(
        await storeAdmin.patch(`${url}/${id}`, { data: { note: "Warranty" } }),
      );
      await dialog.getByRole("textbox", { name: "Model" }).fill("E2");
      const response = saved();
      await dialog.getByRole("button", { name: "Confirm" }).click();
      expect(await (await response).json()).toMatchObject({
        model: "E2",
        note: "Warranty",
      });
      await expect(dialog).toBeHidden();
    });

    await storeTest.step("maintenance task", async () => {
      const dialog = await openFromRow(
        page,
        row,
        "Maintenance Tasks",
        "Maintenance Tasks for Grinder",
      );
      await dialog
        .getByRole("button", { name: "Edit Maintenance Task" })
        .click();
      await json(
        await storeAdmin.patch(`${url}/${id}/tasks/${task.id}`, {
          data: { intervalDays: 7 },
        }),
      );
      await dialog.getByRole("textbox", { name: "Task Name" }).fill("Descale");
      const response = saved();
      await dialog.getByRole("button", { name: "Save" }).click();
      expect(await (await response).json()).toMatchObject({
        intervalDays: 7,
        name: "Descale",
      });
    });
  },
);
