import { expect, test } from "@playwright/test";

import { storageStateOf } from "./auth";
import { confirmDialog, fillLocalizedText, rowOf } from "./dialogs";

const { S3_PUBLIC_URL } = process.env;

test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

test("uploads a store photo to the image storage", async ({
  page,
  request,
}) => {
  test.skip(!S3_PUBLIC_URL, "needs the storage biru-api uploads to");

  const alt = `E2E photo ${crypto.randomUUID().slice(0, 8)}`;
  await page.goto("/en/store-photos");

  const dialog = page.getByRole("dialog", { name: "Create store photo" });
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await page
        .getByRole("button", { name: "Create store photo" })
        .click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await dialog
    .locator('input[type="file"]')
    .setInputFiles("public/images/IMG_4590.jpg");
  await expect(dialog.getByRole("img")).toHaveAttribute("src", /^data:image/);
  await fillLocalizedText(dialog, "Alt text", alt);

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
