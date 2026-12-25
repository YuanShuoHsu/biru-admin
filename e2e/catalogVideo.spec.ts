import { expect } from "@playwright/test";

import type { CatalogItem } from "@/types/catalog";

import { storageStateOf } from "./auth";
import { API_URL, getJson, test } from "./catalogItems";
import { confirmDialog, openFromRow, rowOf } from "./dialogs";

const { S3_PUBLIC_URL } = process.env;

const fixture = (name: string) => `e2e/fixtures/${name}`;

// Playwright 自帶的 Chromium 沒有 H.264，轉檔要用執行環境裝好的 Chrome
// https://playwright.dev/docs/browsers#google-chrome--microsoft-edge
test.use({
  channel: "chrome",
  storageState: storageStateOf("PLATFORM_ADMIN"),
});

test("converts phone videos, animated GIFs and HEIC photos before uploading", async ({
  catalog,
  page,
  platformAdmin,
}) => {
  test.skip(!S3_PUBLIC_URL, "needs the storage biru-api uploads to");
  test.slow();

  await page.goto(`/en/catalog/sections/${catalog.sectionId}`);
  const row = rowOf(page, catalog.name);
  const added = await openFromRow(page, row, "Edit item");
  const input = added.getByLabel("Add images, videos or 3D");

  await input.setInputFiles(fixture("long.mp4"));
  await expect(page.getByText("Videos can't exceed 15 seconds.")).toBeVisible();
  await expect(added.getByRole("img")).toHaveCount(0);

  await input.setInputFiles(
    ["photo.heic", "clip.mov", "animated.gif"].map(fixture),
  );
  await expect(added.getByRole("button", { name: "Play video" })).toHaveCount(
    2,
    { timeout: 60_000 },
  );
  await expect(added.getByRole("img")).toHaveCount(3);
  await confirmDialog(page, "Edit item");

  const { imageUrl, media } = await getJson<CatalogItem>(
    platformAdmin,
    `${API_URL}/api/catalog/items/${catalog.itemId}`,
  );
  expect(imageUrl).toContain(`${S3_PUBLIC_URL}/catalogItem/`);
  expect(media.map(({ type }) => type)).toEqual(["video", "video"]);

  const [clip, animation] = await Promise.all(
    media.map(async ({ url }) => {
      expect(url).toContain("/biru-videos/");
      const response = await fetch(url!);
      expect(response.headers.get("content-type")).toBe("video/mp4");

      return Buffer.from(await response.arrayBuffer());
    }),
  );
  expect(clip.includes("mp4a")).toBe(true);
  expect(clip.includes("+25.0330+121.5654")).toBe(false);
  expect(animation.includes("mp4a")).toBe(false);

  const edited = await openFromRow(page, row, "Edit item");
  await edited.getByRole("button", { name: "Play video" }).first().click();
  const video = page.getByRole("dialog", { name: "Preview" }).locator("video");
  await expect
    .poll(() =>
      video.evaluate(({ currentTime }: HTMLVideoElement) => currentTime),
    )
    .toBeGreaterThan(0);
});
