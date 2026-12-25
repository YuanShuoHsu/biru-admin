import { type Locator, type Page, expect } from "@playwright/test";

import type { SpecialHours } from "@/types/organizations";

import { postAuth } from "./accounts";
import { API_URL, getJson } from "./catalogItems";
import {
  confirmDialog,
  fillDate,
  openDialog,
  openFromRow,
  rowOf,
} from "./dialogs";
import { addDays, dateDigits, today } from "./staff";
import { test } from "./stores";

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const fillHours = async (
  page: Page,
  dialog: Locator,
  opens: string,
  closes: string,
) => {
  for (const day of DAYS)
    await dialog.getByRole("button", { name: day, exact: true }).click();
  const hours = dialog.getByRole("spinbutton", { name: "Hours" });
  await hours.nth(0).click();
  await page.keyboard.type(opens);
  await hours.nth(1).click();
  await page.keyboard.type(closes);
};

test("sets the store's address, phone and opening hours", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const storeUrl = `${API_URL}/api/organizations/${slug}`;

  await page.goto(`/en/organizations/${slug}/location`);
  await expect(
    page.getByText("day boundary: default 04:00", { exact: false }),
  ).toBeVisible();

  const dialog = await openDialog(page, "Edit location");
  await dialog
    .getByRole("textbox", { name: "Street address" })
    .fill("8 Test Road");
  await dialog
    .getByRole("textbox", { name: "Telephone" })
    .pressSequentially("0912345678");
  await fillHours(page, dialog, "0900", "2100");
  await confirmDialog(page, "Edit location");

  await expect(page.getByText("8 Test Road")).toBeVisible();
  await expect(page.getByText(/09:00.*21:00/)).toBeVisible();
  await expect(page.locator('a[href="tel:+886912345678"]')).toBeVisible();
  // 21:00 打烊到隔天 09:00 開店的中間點是 03:00
  await expect(
    page.getByText("day boundary: midpoint of the closing gap"),
  ).toBeVisible();
  const { basis, startsAt } = await getJson<{
    basis: string;
    startsAt: string;
  }>(storeAdmin, `${storeUrl}/business-day`);
  expect(basis).toBe("closingGap");
  expect(startsAt).toContain("T19:00:00");
});

test("shortens the hours of a day, then closes it and takes it back", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const date = addDays(today(), 7);
  const specialHours = () =>
    getJson<SpecialHours[]>(
      storeAdmin,
      `${API_URL}/api/organizations/${slug}/special-hours`,
    );

  await page.goto(`/en/organizations/${slug}/special-hours`);
  const adding = await openDialog(page, "Add special hours");
  await fillDate(page, adding, "Start date", dateDigits(date));
  await fillDate(page, adding, "End date", dateDigits(date));
  await adding.getByRole("switch", { name: "Closed all day" }).uncheck();
  await fillHours(page, adding, "1200", "1500");
  await adding.getByRole("textbox", { name: "Note" }).fill("E2E holiday");
  await confirmDialog(page, "Add special hours");
  const row = page.getByRole("row").filter({ hasText: "E2E holiday" });
  await expect(row).toContainText(/12:00.*15:00/);
  expect(await specialHours()).toMatchObject([
    { note: "E2E holiday", validFrom: date, validThrough: date },
  ]);

  const editing = await openFromRow(page, row, "Edit special hours");
  await editing.getByRole("switch", { name: "Closed all day" }).check();
  await confirmDialog(page, "Edit special hours");
  await expect(
    row.getByRole("gridcell", { exact: true, name: "Closed" }),
  ).toBeVisible();
  expect(await specialHours()).toMatchObject([
    { note: "E2E holiday", openingHours: null, validFrom: date },
  ]);

  await openFromRow(page, row, "Delete special hours");
  await confirmDialog(page, "Delete special hours");
  await expect(page.getByText("No rows.")).toBeVisible();
  expect(await specialHours()).toEqual([]);
});

test("ends special hours early on a past day and keeps the days before it", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const url = `${API_URL}/api/organizations/${slug}/special-hours`;
  const [start, reopened] = [addDays(today(), -3), addDays(today(), -1)];
  const created = await storeAdmin.post(url, {
    data: {
      note: "E2E typhoon",
      openingHours: null,
      validFrom: start,
      validThrough: addDays(today(), 2),
    },
  });
  expect(created.ok(), await created.text()).toBe(true);

  await page.goto(`/en/organizations/${slug}/special-hours`);
  const row = page.getByRole("row").filter({ hasText: "E2E typhoon" });
  const removing = await openFromRow(page, row, "Delete special hours");
  await expect(
    removing.getByText("To reopen early, edit the end date instead."),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(removing).toBeHidden();

  const editing = await openFromRow(page, row, "Edit special hours");
  await fillDate(page, editing, "End date", dateDigits(reopened));
  const response = page.waitForResponse(
    (candidate) => candidate.request().method() === "PATCH",
  );
  await editing.getByRole("button", { name: "Confirm" }).click();
  expect(await (await response).json()).toMatchObject({
    openingHours: null,
    validFrom: start,
    validThrough: reopened,
  });
  await expect(editing).toBeHidden();
});

test("sets the Google review link and shows the change in the audit logs", async ({
  page,
  store: { id, name, slug },
}) => {
  await page.goto(`/en/organizations/${slug}/review`);
  await expect(page.getByText("Not set", { exact: true })).toBeVisible();

  const title = "Edit customer feedback settings";
  const dialog = await openDialog(page, title);
  const link = dialog.getByRole("textbox", { name: "Google review link" });
  await link.fill("http://g.page/r/e2e/review");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(
    dialog.getByText("Enter a URL that starts with https."),
  ).toBeVisible();
  await link.fill("https://g.page/r/e2e/review");
  await confirmDialog(page, title);
  await expect(
    page.getByRole("link", { name: "https://g.page/r/e2e/review" }),
  ).toBeVisible();

  await page.goto(
    `/en/audit-logs?${new URLSearchParams({
      filterField: "organizationId",
      filterOperator: "is",
      filterValue: id,
    })}`,
  );
  const update = page
    .getByRole("row")
    .filter({ has: page.getByRole("gridcell", { name: "Updated" }) });
  await expect(update).toContainText(name);
  // 異動內容在最右邊，畫面外的欄位要捲過去才會出現
  await update.getByRole("gridcell").first().click();
  await page.keyboard.press("End");
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: "Google review link" })
      .getByRole("link", { name: "https://g.page/r/e2e/review" }),
  ).toBeVisible();
});

test("approves a tablet with its pairing code and revokes it", async ({
  page,
  playwright,
  store: { id: organizationId, slug },
}) => {
  const tablet = await playwright.request.newContext();
  const currentTablet = () => tablet.get(`${API_URL}/api/tablets/current`);
  const pairing = await tablet.post(`${API_URL}/api/tablet-pairings`);
  expect(pairing.ok(), await pairing.text()).toBe(true);
  const { code, id, pollSecret } = (await pairing.json()) as {
    code: string;
    id: string;
    pollSecret: string;
  };

  // 平板上的 QR code 打開的網址
  await page.goto(
    `/en/tablets?${new URLSearchParams({ code, organization: slug })}`,
  );
  await expect(page.getByText(`Tablet code ${code}`)).toBeVisible();
  const dialog = await openDialog(page, "Approve this tablet", "Add tablet");
  await expect(
    dialog.getByRole("textbox", { name: "Pairing code" }),
  ).toHaveValue(code);
  await dialog.getByRole("textbox", { name: "Name" }).fill("Counter left");
  await confirmDialog(page, "Add tablet");
  await expect(rowOf(page, "Counter left")).toContainText("Not claimed");

  const claimed = await tablet.post(
    `${API_URL}/api/tablet-pairings/${id}/poll`,
    { data: { pollSecret } },
  );
  expect(await claimed.json()).toMatchObject({
    organizationSlug: slug,
    status: "approved",
  });
  expect((await currentTablet()).status()).toBe(200);
  await expect(rowOf(page, "Counter left")).toContainText("In use");

  await rowOf(page, "Counter left")
    .getByRole("button", { name: "Revoke tablet" })
    .click();
  await confirmDialog(page, "Revoke tablet");
  await expect(rowOf(page, "Counter left")).toBeHidden();
  expect((await currentTablet()).status()).toBe(401);

  await page.goto(
    `/en/audit-logs?${new URLSearchParams({
      filterField: "organizationId",
      filterOperator: "is",
      filterValue: organizationId,
    })}`,
  );
  const update = page
    .getByRole("row")
    .filter({ has: page.getByRole("gridcell", { name: "Updated" }) });
  await update.getByRole("gridcell").first().click();
  await page.keyboard.press("End");
  const revoked = page
    .getByRole("gridcell")
    .filter({ has: page.getByText("Revoked at", { exact: true }) });
  await expect(revoked).toBeVisible();
  await expect(revoked).not.toContainText(/\d{4}-\d{2}-\d{2}T/);

  await tablet.dispose();
});

test("switches the language and keeps it on the account", async ({
  page,
  storeAdmin,
}) => {
  const languageOf = async () => {
    const { user } = await getJson<{ user: { lang: string } }>(
      storeAdmin,
      `${API_URL}/api/auth/get-session?disableCookieCache=true`,
    );

    return user.lang;
  };

  await page.goto("/en/dashboard");
  const japanese = page.getByRole("menuitem", { name: "日本語" });
  await expect(async () => {
    if (!(await japanese.isVisible()))
      await page
        .getByRole("button", { name: "Change Language" })
        .click({ timeout: 1_000 });
    await expect(japanese).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await japanese.click();

  await expect(page).toHaveURL(/\/ja\/dashboard/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("button", { name: "言語を変更" })).toBeVisible();
  expect(await languageOf()).toBe("ja");

  // 同一個 worker 的其他測試也用這個帳號
  const restored = await postAuth(storeAdmin, "update-user", { lang: "en" });
  expect(restored.ok(), await restored.text()).toBe(true);
});
