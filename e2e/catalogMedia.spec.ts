import { type Locator, type Page, expect } from "@playwright/test";

import type { CatalogItem, CatalogModifier } from "@/types/catalog";

import { storageStateOf } from "./auth";
import { API_URL, getJson, test } from "./catalogItems";
import { confirmDialog, openFromRow, rowOf } from "./dialogs";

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
  await added.getByLabel("Add images").setInputFiles(flags("ad", "ae", "af"));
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
  await removed.getByRole("button", { name: "Remove image" }).first().click();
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
    .getByLabel("Add images")
    .setInputFiles(
      flags(
        ...["ad", "ae", "af", "ag", "ai", "al"],
        ...["am", "ao", "ar", "at", "au", "aw"],
      ),
    );
  await expect(
    page.getByText("Only 10 images are allowed besides the cover."),
  ).toBeVisible();
  await expect(added.getByRole("img")).toHaveCount(11);
  await expect(added.getByLabel("Add images")).toBeDisabled();
  await confirmDialog(page, "Edit modifier");
  expect(new Set(await savedImages()).size).toBe(11);

  const cleared = await openFromRow(page, row, "Edit modifier");
  await expect(cleared.getByRole("img")).toHaveCount(11);
  for (let count = 10; count >= 0; count--) {
    await cleared.getByRole("button", { name: "Remove image" }).last().click();
    await expect(cleared.getByRole("img")).toHaveCount(count);
  }
  await confirmDialog(page, "Edit modifier");
  expect(await savedImages()).toEqual([null]);
});
