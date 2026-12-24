import { type APIRequestContext, expect } from "@playwright/test";

import { API_URL } from "./catalogItems";
import { confirmDialog, openDialog } from "./dialogs";
import { createIngredient, createRecipe, localized } from "./ingredients";
import { pollPrinter } from "./printer";
import { test } from "./stores";

const setUpPrinter = async (request: APIRequestContext, slug: string) => {
  const registered = await request.put(
    `${API_URL}/api/organizations/${slug}/invoice-printer`,
  );
  expect(registered.ok(), await registered.text()).toBe(true);
  const credentials = (await registered.json()) as {
    password: string;
    username: string;
  };
  // 印表機來拉過一次才算上線
  expect(await pollPrinter(credentials)).toBe("");

  return credentials;
};

test("prints a note from the order list and says why it can't without a printer", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const ordersPath = `/en/orders/list?organization=${slug}`;
  const printNote = page.getByRole("button", { name: "Print note" });

  await page.goto(ordersPath);
  await expect(printNote).toBeDisabled();

  const credentials = await setUpPrinter(storeAdmin, slug);
  await page.reload();
  await expect(printNote).toBeEnabled();

  const dialog = await openDialog(page, "Print note");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog.getByText("Note is required.")).toBeVisible();

  await dialog
    .getByRole("textbox", { name: "Note" })
    .fill("Thaw 2 packs\nof shrimp");
  await confirmDialog(page, "Print note");
  await expect(page.getByText("Sent to the invoice printer")).toBeVisible();
  expect(await pollPrinter(credentials)).toContain(
    "<text>Thaw 2 packs&#10;</text><text>of shrimp&#10;</text>",
  );
});

test("prints a recipe's ratio, edited before printing", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const credentials = await setUpPrinter(storeAdmin, slug);
  const cheese = await createIngredient(storeAdmin, slug, "Cream cheese");
  const egg = await createIngredient(storeAdmin, slug, "Egg", {
    pieceUnitText: localized("eggs"),
    pieceWeight: "55",
  });
  const recipe = await createRecipe(storeAdmin, slug, "Basque", {
    [cheese.id]: "300",
    [egg.id]: "160",
  });

  await page.goto(`/en/inventory/recipes/${recipe.id}?organization=${slug}`);
  const dialog = await openDialog(page, "Print recipe ratio");
  const note = dialog.getByRole("textbox", { name: "Note" });
  await expect(note).toHaveValue(
    "Basque\nCream cheese 300g : Egg 160g (approx. 3 eggs)",
  );
  await note.fill("Basque\nEgg 160g");
  await dialog.getByRole("textbox", { name: "Copies" }).fill("2");
  await confirmDialog(page, "Print recipe ratio");
  await expect(page.getByText("Sent to the invoice printer")).toBeVisible();
  expect(
    (await pollPrinter(credentials)).match(/<text>Egg 160g&#10;<\/text><cut/g),
  ).toHaveLength(2);
});
