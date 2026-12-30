import { readFile } from "node:fs/promises";

import { type Locator, type Page, expect } from "@playwright/test";

import type { CatalogItem, CatalogModifier } from "@/types/catalog";

import { storageStateOf } from "./auth";
import { API_URL, getJson, test } from "./catalogItems";
import { confirmDialog, openFromRow, rowOf } from "./dialogs";

const ADD_MEDIA = "Add images, videos or 3D";

const { S3_PUBLIC_URL } = process.env;

test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

const flags = (...codes: string[]) =>
  codes.map((code) => `public/images/flags/w20/${code}.png`);

const imagesOf = ({ imageUrl, media }: CatalogItem | CatalogModifier) => [
  imageUrl,
  ...media.map(({ imageUrl }) => imageUrl),
];

const expectImages = (dialog: Locator, urls: (string | null)[]) =>
  expect
    .poll(() =>
      dialog
        .getByRole("img")
        .evaluateAll((images) =>
          images.map((image) => image.getAttribute("src")),
        ),
    )
    .toEqual(urls);

const dragMedia = async (page: Page, source: Locator, target: Locator) => {
  await source.scrollIntoViewIfNeeded();
  const from = (await source.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 20,
  });
  await page.mouse.up();
};

test("adds several images to an item, then changes the cover and the order", async ({
  catalog,
  page,
  platformAdmin,
}) => {
  test.skip(!S3_PUBLIC_URL, "needs the storage biru-api uploads to");
  test.slow();

  const savedImages = async () =>
    imagesOf(
      await getJson<CatalogItem>(
        platformAdmin,
        `${API_URL}/api/catalog/items/${catalog.itemId}`,
      ),
    );
  await page.goto(`/en/catalog/sections/${catalog.sectionId}`);
  const row = rowOf(page, catalog.name);

  const added = await openFromRow(page, row, "Edit item");
  await added.getByLabel(ADD_MEDIA).setInputFiles(flags("ad", "ae", "af"));
  await expect(added.getByRole("img")).toHaveCount(3);
  await expect(added.getByText("Cover", { exact: true })).toBeVisible();
  await confirmDialog(page, "Edit item");

  const [first, second, third] = await savedImages();
  expect(first).toContain(`${S3_PUBLIC_URL}/catalogItem/`);
  expect(second).toContain(`${S3_PUBLIC_URL}/catalogMedia/`);
  expect(third).toContain(`${S3_PUBLIC_URL}/catalogMedia/`);

  const edited = await openFromRow(page, row, "Edit item");
  await expectImages(edited, [first, second, third]);
  await edited.getByRole("button", { name: "Set as cover" }).last().click();
  await expectImages(edited, [third, first, second]);
  await expect(async () => {
    const handles = edited.getByRole("button", { name: "Drag to reorder" });
    await dragMedia(page, handles.first(), handles.last());
    await expectImages(edited, [third, second, first]);
  }).toPass();
  await confirmDialog(page, "Edit item");
  expect(await savedImages()).toEqual([third, second, first]);

  const removed = await openFromRow(page, row, "Edit item");
  await removed
    .getByRole("button", { name: "Remove", exact: true })
    .first()
    .click();
  await expectImages(removed, [second, first]);
  await confirmDialog(page, "Edit item");
  expect(await savedImages()).toEqual([second, first]);
});

test("adds images to a modifier up to the limit and clears them", async ({
  catalog,
  page,
  platformAdmin,
}) => {
  test.skip(!S3_PUBLIC_URL, "needs the storage biru-api uploads to");
  test.slow();

  const savedImages = async () =>
    imagesOf(
      await getJson<CatalogModifier>(
        platformAdmin,
        `${API_URL}/api/catalog/modifiers/${catalog.modifierId}`,
      ),
    );
  await page.goto(`/en/catalog/modifier-groups/${catalog.modifierGroupId}`);
  const row = rowOf(page, catalog.name);

  const added = await openFromRow(page, row, "Edit modifier");
  await added
    .getByLabel(ADD_MEDIA)
    .setInputFiles(
      flags(
        ...["ad", "ae", "af", "ag", "ai", "al"],
        ...["am", "ao", "ar", "at", "au", "aw"],
      ),
    );
  await expect(
    page.getByText("Only 10 are allowed besides the cover."),
  ).toBeVisible();
  await expect(added.getByRole("img")).toHaveCount(11);
  await expect(added.getByLabel(ADD_MEDIA)).toBeDisabled();
  await confirmDialog(page, "Edit modifier");
  expect(new Set(await savedImages()).size).toBe(11);

  const cleared = await openFromRow(page, row, "Edit modifier");
  await expect(cleared.getByRole("img")).toHaveCount(11);
  for (let count = 10; count >= 0; count--) {
    await cleared
      .getByRole("button", { name: "Remove", exact: true })
      .last()
      .click();
    await expect(cleared.getByRole("img")).toHaveCount(count);
  }
  await confirmDialog(page, "Edit modifier");
  expect(await savedImages()).toEqual([null]);
});

test("adds a 3D model with a generated preview and uploads it", async ({
  catalog,
  page,
  platformAdmin,
}) => {
  test.skip(!S3_PUBLIC_URL, "needs the storage biru-api uploads to");
  test.slow();

  await page.goto(`/en/catalog/sections/${catalog.sectionId}`);
  const row = rowOf(page, catalog.name);
  const added = await openFromRow(page, row, "Edit item");
  const input = added.getByLabel(ADD_MEDIA);

  await input.setInputFiles([
    { buffer: Buffer.from("text"), mimeType: "text/plain", name: "note.txt" },
    { buffer: Buffer.from("raw"), mimeType: "", name: "IMG_0001.DNG" },
    { buffer: Buffer.from("text"), mimeType: "", name: "broken.glb" },
  ]);
  for (const message of [
    "This file isn't supported.",
    "ProRAW (.dng) photos can't be uploaded.",
    "This 3D file can't be read.",
  ])
    await expect(page.getByText(message)).toBeVisible();
  await expect(added.getByRole("img")).toHaveCount(0);

  // 只有 3D 模型時，用它的預覽圖當封面
  await input.setInputFiles("e2e/fixtures/cube.glb");
  // CI 用軟體畫 3D，預覽圖要等幾秒；處理中的轉圈也是 img，所以先等按鈕
  await expect(
    added.getByRole("button", { name: "View 3D model" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(added.getByRole("img")).toHaveCount(2);
  await confirmDialog(page, "Edit item");

  const { media } = await getJson<CatalogItem>(
    platformAdmin,
    `${API_URL}/api/catalog/items/${catalog.itemId}`,
  );
  expect(media).toHaveLength(1);
  const [{ imageUrl, type, url }] = media;
  expect(type).toBe("model");
  expect(imageUrl).toContain(`${S3_PUBLIC_URL}/catalogMedia/`);
  expect(url).toContain("/biru-models/");
  const uploaded = await fetch(url!);
  expect(uploaded.headers.get("content-type")).toBe("model/gltf-binary");
  expect(
    Buffer.from(await uploaded.arrayBuffer()).equals(
      await readFile("e2e/fixtures/cube.glb"),
    ),
  ).toBe(true);

  const edited = await openFromRow(page, row, "Edit item");
  // 減少動態時只畫一次，CI 用軟體一直畫會卡住整頁
  await page.emulateMedia({ reducedMotion: "reduce" });
  await edited.getByRole("button", { name: "View 3D model" }).click();
  const preview = page.getByRole("dialog", { name: "Preview" });
  await expect(preview.locator("canvas")).toBeVisible({ timeout: 30_000 });
  await expect(preview.getByRole("progressbar")).toHaveCount(0, {
    timeout: 30_000,
  });
  await expect(preview.getByRole("alert")).toHaveCount(0);
});
