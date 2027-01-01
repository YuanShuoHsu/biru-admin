import { type Locator, type Page, expect } from "@playwright/test";

import { API_URL, getJson } from "./catalogItems";
import { confirmDialog, openDialog } from "./dialogs";
import { pollLabelPrinter, pollPrinter } from "./printer";
import { addDiningTables, test } from "./stores";

const openInStore = (page: Page, slug: string) =>
  page.goto(`/en/organizations/${slug}/in-store`);

const cardOf = (page: Page, title: string) =>
  page
    .locator(".MuiCard-root")
    .filter({ has: page.getByRole("heading", { exact: true, name: title }) });

test("makes table and counter QR codes, replaces them and brings the old ones back", async ({
  page,
  playwright,
  store,
  storeAdmin,
}) => {
  test.slow();

  await addDiningTables(storeAdmin, store.slug, [2, 5]);
  await openInStore(page, store.slug);
  const tables = cardOf(page, "Table ordering QR code");
  const counter = cardOf(page, "Counter ordering QR code");
  const urlIn = async (card: typeof counter) =>
    (await card.getByText(/^https?:\/\//).textContent()) ?? "";

  await test.step("table QR code", async () => {
    await tables.getByRole("combobox", { name: "Table number" }).click();
    await expect(page.getByRole("option")).toHaveText(["Table 2", "Table 5"]);
    await page.getByRole("option", { name: "Table 2" }).click();
    await expect(tables.getByText(/tableNumber=2&tableToken=/)).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      tables.getByRole("button", { name: "Download" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`table-2-${store.slug}.png`);
  });

  // 客人掃到的網址還能不能點餐
  const guest = await playwright.request.newContext();
  const accepts = async (orderUrl: string) => {
    const modeToken = new URL(orderUrl).searchParams.get("modeToken") ?? "";
    const scanned = await guest.get(
      `${API_URL}/api/organizations/${store.slug}/order-qr?${new URLSearchParams({ mode: "counter", modeToken })}`,
      { maxRedirects: 0 },
    );

    return scanned.headers()["set-cookie"] !== undefined;
  };

  const printed = await urlIn(counter);
  expect(await accepts(printed)).toBe(true);

  await test.step("replace", async () => {
    await openDialog(page, "Replace QR codes");
    await confirmDialog(page, "Replace QR codes");
    await expect(
      page.getByText("QR codes replaced. Print and put up the new ones."),
    ).toBeVisible();
    await expect(counter.getByText(printed, { exact: true })).toHaveCount(0);
    expect(await accepts(printed)).toBe(false);
    expect(await accepts(await urlIn(counter))).toBe(true);
  });

  await test.step("restore", async () => {
    await openDialog(page, "Restore previous codes");
    await confirmDialog(page, "Restore previous codes");
    await expect(page.getByText("Previous QR codes restored")).toBeVisible();
    await expect(counter.getByText(printed, { exact: true })).toBeVisible();
    expect(await accepts(printed)).toBe(true);
  });

  await guest.dispose();
});

test("turns the Meow-thru on and off, and only takes orders while it is on", async ({
  page,
  playwright,
  store,
}) => {
  await openInStore(page, store.slug);
  const driveThru = cardOf(page, "Meow-thru ordering QR code");
  const orderUrl = driveThru.getByText(/^https?:\/\//);
  const toggle = async () => {
    const dialog = await openDialog(page, "Set up Meow-thru");
    await expect(dialog.getByText(store.name, { exact: true })).toBeVisible();
    await dialog
      .getByRole("switch", { name: "This store has a Meow-thru" })
      .click();
    await confirmDialog(page, "Set up Meow-thru");
  };

  await expect(
    driveThru.getByText("This store doesn't have a Meow-thru", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(orderUrl).toHaveCount(0);

  await toggle();
  await expect(orderUrl).toBeVisible();
  const modeToken =
    new URL((await orderUrl.textContent()) ?? "").searchParams.get(
      "modeToken",
    ) ?? "";

  const guest = await playwright.request.newContext();
  const accepts = async () => {
    const scanned = await guest.get(
      `${API_URL}/api/organizations/${store.slug}/order-qr?${new URLSearchParams({ mode: "driveThru", modeToken })}`,
      { maxRedirects: 0 },
    );

    return scanned.headers()["set-cookie"] !== undefined;
  };
  expect(await accepts()).toBe(true);

  await toggle();
  await expect(orderUrl).toHaveCount(0);
  expect(await accepts()).toBe(false);

  await guest.dispose();
});

test("adds, renames and deletes a kitchen station", async ({ page, store }) => {
  await openInStore(page, store.slug);
  const card = cardOf(page, "Kitchen stations");
  await expect(card.getByText("No kitchen stations yet")).toBeVisible();

  const name = card.getByRole("textbox", { name: "Name" });
  await expect(async () => {
    await name.fill("Bar", { timeout: 1_000 });
    await card
      .getByRole("button", { name: "Add station" })
      .click({ timeout: 1_000 });
    await expect(card.getByText("Bar", { exact: true })).toBeVisible({
      timeout: 3_000,
    });
  }).toPass();

  const renaming = await openDialog(page, "Rename");
  await renaming.getByRole("textbox", { name: "Name" }).fill("Drinks");
  await confirmDialog(page, "Rename");
  await expect(card.getByText("Drinks", { exact: true })).toBeVisible();

  await openDialog(page, "Delete station");
  await confirmDialog(page, "Delete station");
  await expect(card.getByText("No kitchen stations yet")).toBeVisible();
});

test("sets up the invoice printer, shows its password once, resets and removes it", async ({
  page,
  store,
}) => {
  await openInStore(page, store.slug);
  const card = cardOf(page, "Invoice printer");
  const password = card.getByRole("textbox", { name: "Password" });
  const username = card.getByRole("textbox", { exact: true, name: "ID" });

  await expect(async () => {
    if (!(await password.isVisible()))
      await card
        .getByRole("button", { name: "Set up printer" })
        .click({ timeout: 1_000 });
    await expect(password).toBeVisible({ timeout: 3_000 });
  }).toPass();
  await expect(card.getByText("Offline", { exact: true })).toBeVisible();
  const first = await password.inputValue();

  await page.reload();
  await expect(username).not.toHaveValue("");
  await expect(password).toHaveCount(0);

  await openDialog(page, "Reset password");
  await confirmDialog(page, "Reset password");
  await expect(password).toBeVisible();
  // 不把密碼寫進測試報告
  expect((await password.inputValue()) === first).toBe(false);

  await openDialog(page, "Remove printer");
  await confirmDialog(page, "Remove printer");
  await expect(
    card.getByRole("button", { name: "Set up printer" }),
  ).toBeVisible();
});

test("connects the label printer and shows when its cover is open", async ({
  page,
  store,
}) => {
  await openInStore(page, store.slug);
  const card = cardOf(page, "Label printer");
  const password = card.getByRole("textbox", { name: "Password" });

  await expect(async () => {
    if (!(await password.isVisible()))
      await card
        .getByRole("button", { name: "Set up label printer" })
        .click({ timeout: 1_000 });
    await expect(password).toBeVisible({ timeout: 3_000 });
  }).toPass();
  await expect(card.getByRole("textbox", { name: "Server URL" })).toHaveValue(
    /\/api\/printers\/cloudprnt$/,
  );
  await expect(card.getByText("Offline", { exact: true })).toBeVisible();

  const credentials = {
    password: await password.inputValue(),
    username: await card
      .getByRole("textbox", { name: "User name" })
      .inputValue(),
  };
  expect(await pollLabelPrinter(credentials, "420%20Cover%20open")).toBeNull();
  await page.reload();
  await expect(card.getByText("Online", { exact: true })).toBeVisible();
  await expect(card.getByText("Label printer cover open")).toBeVisible();

  await openDialog(page, "Remove label printer");
  await confirmDialog(page, "Remove label printer");
  await expect(
    card.getByRole("button", { name: "Set up label printer" }),
  ).toBeVisible();
});

test("prints a slip for every table and for the counter on the invoice printer", async ({
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  await addDiningTables(storeAdmin, store.slug, [1, 2, 3]);
  await openInStore(page, store.slug);
  const tables = cardOf(page, "Table ordering QR code");
  const counter = cardOf(page, "Counter ordering QR code");
  const printer = cardOf(page, "Invoice printer");
  const printAll = tables.getByRole("button", {
    name: "Print all table cards",
  });

  await expect(printAll).toBeDisabled();

  await printer.getByRole("button", { name: "Set up printer" }).click();
  const password = printer.getByRole("textbox", { name: "Password" });
  await expect(password).toBeVisible();
  const credentials = {
    password: await password.inputValue(),
    username: await printer
      .getByRole("textbox", { exact: true, name: "ID" })
      .inputValue(),
  };
  expect(await pollPrinter(credentials)).toBe("");

  await page.reload();
  await expect(printAll).toBeEnabled();
  await openDialog(page, "Print all table cards");
  await confirmDialog(page, "Print all table cards");
  await expect(page.getByText("Sent to the invoice printer")).toBeVisible();
  expect((await pollPrinter(credentials)).match(/<ePOSPrint>/g)).toHaveLength(
    3,
  );

  await counter.getByRole("button", { name: "Print slip" }).click();
  await expect(async () => {
    expect((await pollPrinter(credentials)).match(/<ePOSPrint>/g)).toHaveLength(
      1,
    );
  }).toPass();
});

test("sets the Wi-Fi printed on the table cards and clears it", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const savedWifi = () =>
    getJson(storeAdmin, `${API_URL}/api/organizations/${slug}/wifi`);
  const save = async (ssid: string, password: string) => {
    const dialog = await openDialog(page, "Set up Wi-Fi");
    await dialog.getByRole("textbox", { name: "Wi-Fi name" }).fill(ssid);
    await dialog
      .getByRole("textbox", { name: "Wi-Fi password" })
      .fill(password);
    await confirmDialog(page, "Set up Wi-Fi");
  };

  await openInStore(page, slug);
  const card = cardOf(page, "Wi-Fi");
  await expect(card).toContainText("Not set");

  await save("Biru Guest", "coffee-time");
  await expect(card).toContainText("Wi-Fi name: Biru Guest");
  await expect(card).toContainText("Wi-Fi password: coffee-time");
  expect(await savedWifi()).toMatchObject({
    password: "coffee-time",
    ssid: "Biru Guest",
  });

  await save("", "");
  await expect(card).toContainText("Not set");
});

test("sets the takeout label size with a live preview and turns printing off", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const widthOf = (image: Locator) =>
    image.evaluate((element: HTMLImageElement) => element.naturalWidth);

  await openInStore(page, slug);
  const card = cardOf(page, "Takeout labels");
  await expect(card).toContainText("Label size: 40 × 30 mm (W × H)");
  await expect.poll(() => widthOf(card.getByRole("img"))).toBe(320);

  const dialog = await openDialog(page, "Set up labels");
  const width = dialog.getByRole("textbox", { name: "Label width (mm)" });
  await width.fill("50");
  await expect.poll(() => widthOf(dialog.getByRole("img"))).toBe(400);

  await width.fill("60");
  await dialog.getByRole("switch", { name: "Print automatically" }).click();
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(
    dialog.getByText("Enter a whole number from 30 to 54."),
  ).toBeVisible();

  await width.fill("50");
  await confirmDialog(page, "Set up labels");
  await expect(card).toContainText("Label size: 50 × 30 mm (W × H)");
  await expect(card).toContainText("Print automatically: Off");
  expect(
    await getJson(
      storeAdmin,
      `${API_URL}/api/organizations/${slug}/order-label-setting`,
    ),
  ).toEqual({ autoPrint: false, heightMm: 30, widthMm: 50 });
});
