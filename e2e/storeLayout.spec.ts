import { type Page, expect } from "@playwright/test";

import type {
  StoreLayoutData,
  StoreLayoutFloor,
  StoreLayoutItem,
} from "@/types/storeLayout";

import { postAuth } from "./accounts";
import { API_URL, getJson } from "./catalogItems";
import { joinsMenuSocket } from "./pages";
import { json } from "./staff";
import { addDiningTables, test } from "./stores";

const boxAt = (
  floor: StoreLayoutFloor,
  label: string,
  x: number,
  z: number,
) => ({
  depth: 0.6,
  elevation: 0,
  floor,
  height: 0.75,
  label,
  width: 0.6,
  x,
  z,
});

const tableAt = (
  floor: StoreLayoutFloor,
  tableNumber: number,
): StoreLayoutItem => ({
  ...boxAt(floor, "table", 2, 3),
  kind: "front",
  tableNumber,
});

const LAYOUT: StoreLayoutData = {
  items: [
    tableAt("ground", 1),
    tableAt("upper", 2),
    { ...boxAt("upper", "kettle", 1, 1), kind: "bar" },
  ],
  seats: [boxAt("ground", "seat", 1, 3), boxAt("upper", "seat", 1, 3)],
};

// 整張圖只有一種顏色代表場景沒畫出來
const colorsIn = (page: Page, png: Buffer) =>
  page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext(
      "2d",
    )!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);

    return new Set(new Uint32Array(data.buffer)).size;
  }, png.toString("base64"));

test("draws the store in 3D, exports it and marks a table once it orders", async ({
  page,
  playwright,
  store,
  storeAdmin,
}) => {
  test.slow();

  const storeUrl = `${API_URL}/api/organizations/${store.slug}`;
  const path = `/en/store-layout?organization=${store.slug}`;

  await page.goto(path);
  await expect(
    page.getByText("This organization has no store layout yet."),
  ).toBeVisible();

  await addDiningTables(storeAdmin, store.slug, [1, 2]);
  await json(
    await storeAdmin.put(`${storeUrl}/store-layout`, {
      data: { data: LAYOUT },
    }),
  );

  const joined = joinsMenuSocket(page);
  await page.goto(path);
  await joined();
  const ground = page.getByText("1F: 1 table, 1 seat, 0 tables with active");
  const upper = page.getByText("2F: 1 table, 1 seat, 0 tables with active");
  await expect(ground).toBeVisible();
  await expect(upper).toHaveCount(0);

  // 測試的瀏覽器沒有顯示卡，寫實模式會讓整頁卡住，留到最後才開
  const realistic = page.getByRole("switch", { name: "Realistic" });
  await expect(realistic).not.toBeChecked();

  await test.step("export", async () => {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export PNG" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(
      `store-layout-ground-iso-${store.slug}.png`,
    );
    const chunks: Buffer[] = [];
    for await (const chunk of await download.createReadStream())
      chunks.push(chunk as Buffer);
    expect(await colorsIn(page, Buffer.concat(chunks))).toBeGreaterThan(20);
  });

  await test.step("switch floors", async () => {
    await page.getByRole("button", { exact: true, name: "2F" }).click();
    await expect(upper).toBeVisible();
    await expect(ground).toHaveCount(0);
  });

  await test.step("order from table 2, then cancel it", async () => {
    await json(
      await postAuth(storeAdmin, "organization/update", {
        data: { openingHours: "Mo-Su 00:00-00:00" },
        organizationId: store.id,
      }),
    );
    const {
      data: [{ id: catalogItemId }],
    } = await getJson<{ data: { id: string }[] }>(
      storeAdmin,
      `${storeUrl}/catalog?quickFilterValue=Cookie`,
    );
    const { id: menuItemId } = await json<{ id: string }>(
      await storeAdmin.post(`${storeUrl}/menu-items`, {
        data: { catalogItemId, offer: { price: "105" } },
      }),
    );
    const { token: tableToken } = await getJson<{ token: string }>(
      storeAdmin,
      `${storeUrl}/dine-in-tables/2/token`,
    );
    const guest = await playwright.request.newContext();
    const scanned = await guest.get(`${storeUrl}/order-qr`, {
      maxRedirects: 0,
      params: { mode: "dineIn", tableNumber: 2, tableToken },
    });
    expect(scanned.status()).toBe(303);
    const { id: orderId } = await json<{ id: string }>(
      await guest.post(`${storeUrl}/orders`, {
        data: {
          customer: { name: "Guest", telephone: "+886912345678" },
          invoice: { type: "personal" },
          items: [{ addOns: [], menuItemId, modifiers: {}, quantity: 1 }],
          mode: "dineIn",
          payment: "Cash",
          tableNumber: 2,
        },
      }),
    );
    await guest.dispose();

    await expect(
      page.getByText("2F: 1 table, 1 seat, 1 table with active orders"),
    ).toBeVisible();

    await json(
      await storeAdmin.patch(`${storeUrl}/orders/transitions/OrderCancelled`, {
        data: { orderIds: [orderId] },
      }),
    );
    await expect(upper).toBeVisible();
  });

  await test.step("load the equipment model", async () => {
    const [model] = await Promise.all([
      page.waitForResponse(/\/models\/kettle\.glb$/),
      realistic.click(),
    ]);
    expect(model.ok()).toBe(true);
  });
});
