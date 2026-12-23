import { type Page, expect } from "@playwright/test";

import { API_URL, getJson } from "./catalogItems";
import { confirmDialog, openFromRow, rowOf } from "./dialogs";
import { createIngredient, ingredientNamed } from "./ingredients";
import { test } from "./stores";

const openDeletedRecords = (page: Page, storeName: string) =>
  page.goto(
    `/en/deleted-records?${new URLSearchParams({
      filterField: "organizationName",
      filterOperator: "equals",
      filterValue: storeName,
    })}`,
  );

test("restores deleted records one by one and in a batch", async ({
  page,
  store: { name, slug },
  storeAdmin,
}) => {
  const stationsUrl = `${API_URL}/api/organizations/${slug}/kitchen-stations`;

  for (const ingredient of ["Flour", "Sugar"]) {
    const { id } = await createIngredient(storeAdmin, slug, ingredient);
    const deleted = await storeAdmin.delete(`${API_URL}/api/ingredients/${id}`);
    expect(deleted.ok(), await deleted.text()).toBe(true);
  }
  const created = await storeAdmin.post(stationsUrl, { data: { name: "Bar" } });
  expect(created.ok(), await created.text()).toBe(true);
  const { id: stationId } = (await created.json()) as { id: string };
  expect((await storeAdmin.delete(`${stationsUrl}/${stationId}`)).ok()).toBe(
    true,
  );

  await openDeletedRecords(page, name);
  await openFromRow(page, rowOf(page, "Flour"), "Restore");
  await confirmDialog(page, "Restore");
  await expect(page.getByText("Flour restored")).toBeVisible();
  await expect(rowOf(page, "Flour")).toBeHidden();
  expect(await ingredientNamed(storeAdmin, slug, "Flour")).toBeDefined();
  expect(await ingredientNamed(storeAdmin, slug, "Sugar")).toBeUndefined();

  await page.getByRole("button", { name: "Batch Restore Records" }).click();
  await page.getByRole("checkbox", { name: "Select all rows" }).check();
  const submit = "Restore Selected Records (2)";
  await page.getByRole("button", { name: submit }).click();
  const dialog = page.getByRole("dialog", { name: submit });
  await expect(dialog).toContainText("Sugar");
  await expect(dialog).toContainText("Bar");
  await confirmDialog(page, submit);
  await expect(page.getByText("Restored 2 records")).toBeVisible();
  await expect(rowOf(page, "Sugar")).toBeHidden();
  expect(await ingredientNamed(storeAdmin, slug, "Sugar")).toBeDefined();
  expect(
    (await getJson<{ name: string }[]>(storeAdmin, stationsUrl)).map(
      ({ name: stationName }) => stationName,
    ),
  ).toEqual(["Bar"]);
});
