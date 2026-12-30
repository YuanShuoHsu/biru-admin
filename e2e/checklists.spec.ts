import { type APIRequestContext, type Page, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

import { API_URL } from "./catalogItems";
import { confirmDialog, openDialog, openFromRow, rowOf } from "./dialogs";
import { json } from "./staff";
import { test } from "./stores";

const openTab = (page: Page, tab: string, slug: string) =>
  page.goto(`/en/checklists/${tab}?organization=${slug}`);

const createTemplate = async (
  storeAdmin: APIRequestContext,
  slug: string,
  name: string,
) =>
  json(
    await storeAdmin.post(
      `${API_URL}/api/organizations/${slug}/checklists/templates`,
      {
        data: {
          enabled: true,
          items: [
            { label: "Lock the door", type: "check" },
            {
              label: "Fridge",
              maxValue: 7,
              minValue: 0,
              type: "number",
              unit: "°C",
            },
          ],
          name,
          timing: "closing",
        },
      },
    ),
  );

test("adds a checklist, edits it and deletes it", async ({
  page,
  store: { slug },
}) => {
  await openTab(page, "templates", slug);
  const created = await openDialog(page, "Add checklist");
  await created.getByRole("textbox", { name: "Name" }).fill("Morning");
  await created.getByRole("combobox", { name: "Timing" }).click();
  await page.getByRole("option", { name: "Opening" }).click();
  await created
    .getByRole("textbox", { name: "Item" })
    .first()
    .fill("Lights on");
  await created.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Checklist added")).toBeVisible();

  const edited = await openFromRow(
    page,
    rowOf(page, "Morning"),
    "Edit checklist",
  );
  await edited.getByRole("textbox", { name: "Name" }).fill("Opening duties");
  await edited.getByRole("button", { name: "Add item" }).click();
  await edited.getByRole("textbox", { name: "Item" }).last().fill("Till ready");
  await edited.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Checklist updated")).toBeVisible();

  await openTab(page, "today", slug);
  await expect(page.getByText("Opening duties")).toBeVisible();
  await expect(page.getByText("0/2 filled")).toBeVisible();

  await openTab(page, "templates", slug);
  await openFromRow(page, rowOf(page, "Opening duties"), "Delete checklist");
  await confirmDialog(page, "Delete checklist");
  await expect(page.getByText("Checklist deleted")).toBeVisible();
  await expect(rowOf(page, "Opening duties")).toHaveCount(0);
});

test("fills in today's checklist, explains a bad value and finds it in the history", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  await createTemplate(storeAdmin, slug, "Closing duties");
  await openTab(page, "today", slug);

  const door = page.getByRole("button", { name: /Lock the door/ });
  await expect(async () => {
    if (await page.getByText("0/2 filled").isVisible())
      await door.click({ timeout: 1_000 });
    await expect(page.getByText("1/2 filled")).toBeVisible({ timeout: 2_000 });
  }).toPass();

  await page.getByRole("button", { name: /Fridge/ }).click();
  const dialog = page.getByRole("dialog", { name: "Fridge" });
  await dialog.getByRole("textbox", { name: "Number" }).fill("12");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  // 超出 0 到 7 度要寫處置說明
  const note = dialog.getByRole("textbox", { name: "Corrective action" });
  await expect(note).toHaveAttribute("aria-invalid", "true");
  await note.fill("Called the technician");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Out of range")).toBeVisible();
  await expect(page.getByText(/^Completed /)).toBeVisible();

  // 網址沒帶分頁會再轉址載入一次，機器忙時會超過等待時間
  await page.goto(
    `/en/checklists/history?organization=${slug}&page=1&pageSize=10`,
  );
  const row = page.getByRole("row").filter({ hasText: "Closing duties" });
  await expect(row).toContainText("Completed", { timeout: 15_000 });
  const viewed = await openFromRow(page, row, "View items", /Closing duties/);
  await expect(viewed.getByText(/Called the technician/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewed).toBeHidden();

  const csv = page.getByRole("menuitem", { name: "Download as CSV" });
  await expect(async () => {
    if (!(await csv.isVisible()))
      await page
        .getByRole("button", { exact: true, name: "Export" })
        .click({ timeout: 1_000 });
    await expect(csv).toBeVisible({ timeout: 1_000 });
  }).toPass();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    csv.click(),
  ]);
  const text = await readFile(await download.path(), "utf8");
  expect(text).toContain("Lock the door");
  expect(text).toContain("Called the technician");
});

test("shares a brand checklist with every store and lets a store adjust it", async ({
  page,
  store: { slug },
}) => {
  const name = `Brand ${slug}`;
  await page.goto("/en/checklist-templates");
  const created = await openDialog(page, "Add checklist");
  await created.getByRole("textbox", { name: "Name" }).fill(name);
  await created
    .getByRole("textbox", { name: "Item" })
    .first()
    .fill("Change fryer oil");
  await created.getByRole("button", { name: "Add item" }).click();
  await created.getByRole("textbox", { name: "Item" }).last().fill("Lights on");
  await created.getByRole("button", { name: "Add item" }).click();
  await created
    .getByRole("textbox", { name: "Item" })
    .last()
    .fill("Till ready");
  await created.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Checklist added")).toBeVisible();

  await openTab(page, "templates", slug);
  await expect(
    rowOf(page, name).getByRole("button", { name: "Delete checklist" }),
  ).toHaveCount(0);
  const adjusted = await openFromRow(
    page,
    rowOf(page, name),
    "Adjust brand checklist",
  );
  await adjusted.getByRole("checkbox", { name: "Change fryer oil" }).uncheck();
  await adjusted.getByRole("button", { name: "Add item" }).click();
  await adjusted.getByRole("textbox", { name: "Item" }).fill("Set up terrace");
  await adjusted.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Checklist updated")).toBeVisible();

  await openTab(page, "today", slug);
  await expect(page.getByText(name)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Set up terrace/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Change fryer oil/ }),
  ).toHaveCount(0);

  await page.goto("/en/checklist-templates");
  await expect(rowOf(page, name)).not.toContainText("Set up terrace");
  await openFromRow(page, rowOf(page, name), "Delete checklist");
  await confirmDialog(page, "Delete checklist");
  await expect(page.getByText("Checklist deleted")).toBeVisible();
});
