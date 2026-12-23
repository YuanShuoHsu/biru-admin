import { expect, test } from "@playwright/test";

import { storageStateOf } from "./auth";

test.use({ storageState: storageStateOf("OWNER") });

test("keeps a date typed after a rejected save", async ({ page }) => {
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
});
