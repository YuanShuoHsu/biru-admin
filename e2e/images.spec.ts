import { type Page, expect, test } from "@playwright/test";

import { storageStateOf } from "./auth";
import { API_URL, getJson } from "./catalogItems";
import {
  confirmDialog,
  fillDate,
  fillLocalizedText,
  openDialog,
  openFromRow,
  rowOf,
} from "./dialogs";
import { addDays, dateDigits, today } from "./staff";

const { S3_PUBLIC_URL } = process.env;

test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

const IMAGE_PATH = "public/images/IMG_4590.jpg";

const newAlt = () => `E2E photo ${crypto.randomUUID().slice(0, 8)}`;

const createWithImage = async (page: Page, title: string, alt: string) => {
  const dialog = await openDialog(page, title);
  await dialog.locator('input[type="file"]').setInputFiles(IMAGE_PATH);
  await expect(dialog.getByRole("img")).toHaveAttribute("src", /^data:image/);
  await fillLocalizedText(dialog, "Alt text", alt);

  return dialog;
};

test("uploads a store photo to the image storage", async ({
  page,
  request,
}) => {
  test.skip(!S3_PUBLIC_URL, "needs the storage biru-api uploads to");

  const alt = newAlt();
  await page.goto("/en/store-photos");
  await createWithImage(page, "Create store photo", alt);

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/api/store-photos"),
    ),
    confirmDialog(page, "Create store photo"),
  ]);
  expect(response.ok()).toBe(true);
  const { imageUrl } = (await response.json()) as { imageUrl: string };
  expect(imageUrl.startsWith(`${S3_PUBLIC_URL}/storePhoto/`)).toBe(true);

  const image = await request.get(imageUrl);
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toMatch(/^image\/(jpeg|webp)$/);

  const row = rowOf(page, alt);
  await expect(row).toBeVisible();
  await row
    .getByRole("button", { name: "Delete store photo", exact: true })
    .click();
  await confirmDialog(page, "Delete store photo");
  await expect(row).toHaveCount(0);
});

test("hides a store photo, then deletes several together", async ({
  page,
  request,
}) => {
  test.skip(!S3_PUBLIC_URL, "needs the storage biru-api uploads to");

  const alts = [newAlt(), newAlt()];
  const shown = async () =>
    (
      await getJson<{ alt: string }[]>(
        request,
        `${API_URL}/api/store-photos/active?lang=en`,
      )
    ).filter(({ alt }) => alts.includes(alt)).length;
  await page.goto("/en/store-photos");
  for (const alt of alts) {
    await createWithImage(page, "Create store photo", alt);
    await confirmDialog(page, "Create store photo");
    await expect(rowOf(page, alt)).toBeVisible();
  }
  expect(await shown()).toBe(2);

  const dialog = await openFromRow(
    page,
    rowOf(page, alts[0]),
    "Edit store photo",
  );
  await dialog.getByRole("switch", { name: "Active" }).uncheck();
  await confirmDialog(page, "Edit store photo");
  await expect(
    rowOf(page, alts[0]).getByText("Inactive", { exact: true }),
  ).toBeVisible();
  expect(await shown()).toBe(1);

  await page.getByRole("button", { name: "Batch Delete Store Photos" }).click();
  for (const alt of alts) await rowOf(page, alt).getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Delete Selected Store Photos (2)" })
    .click();
  await confirmDialog(page, "Delete Selected Store Photos (2)");
  await expect(page.getByText("Deleted 2 store photos")).toBeVisible();
  for (const alt of alts) await expect(rowOf(page, alt)).toHaveCount(0);
});

test("schedules a banner, shows it at once, then deletes it", async ({
  page,
  request,
}) => {
  test.skip(!S3_PUBLIC_URL, "needs the storage biru-api uploads to");

  const alt = newAlt();
  const isShown = async () =>
    (
      await getJson<{ alt: string }[]>(
        request,
        `${API_URL}/api/banners/active?lang=en`,
      )
    ).some((banner) => banner.alt === alt);
  await page.goto("/en/banners");
  const created = await createWithImage(page, "Create banner", alt);
  await created.getByRole("textbox", { name: "Link" }).fill("/order");
  const startsOn = addDays(today(), 1);
  await fillDate(page, created, "Starts at", `${dateDigits(startsOn)}0930AM`);
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/api/banners"),
    ),
    confirmDialog(page, "Create banner"),
  ]);
  expect(await response.json()).toMatchObject({
    startsAt: new Date(`${startsOn}T09:30:00+08:00`).toISOString(),
    url: "/order",
  });
  const row = rowOf(page, alt);
  await expect(row.getByText("Scheduled")).toBeVisible();
  expect(await isShown()).toBe(false);

  const edited = await openFromRow(page, row, "Edit banner");
  await edited
    .getByRole("group", { name: "Starts at" })
    .getByRole("spinbutton", { name: "Month" })
    .click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await confirmDialog(page, "Edit banner");
  await expect(row.getByText("Live")).toBeVisible();
  expect(await isShown()).toBe(true);

  await openFromRow(page, row, "Delete banner");
  await confirmDialog(page, "Delete banner");
  await expect(page.getByText("Banner deleted")).toBeVisible();
  await expect(row).toHaveCount(0);
  expect(await isShown()).toBe(false);
});
