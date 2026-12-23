import { expect } from "@playwright/test";

import type { StoreOrderReview } from "@/types/orders";

import { readMail } from "./accounts";
import { API_URL, getJson } from "./catalogItems";
import { confirmDialog, openFromRow } from "./dialogs";
import { test } from "./sales";
import { json } from "./staff";

test("replies to a customer's feedback, edits the reply and deletes it", async ({
  page,
  salesStore: { customerEmail, orderId, orderNumber, slug },
  storeAdmin,
}) => {
  const storeUrl = `${API_URL}/api/organizations/${slug}`;
  const comment = "Crisp cookies";
  // 下單的會員就是門市管理員自己
  await json(
    await storeAdmin.put(`${storeUrl}/orders/${orderId}/review`, {
      data: { comment, rating: 4 },
    }),
  );
  const reply = async () =>
    (
      await getJson<{ data: StoreOrderReview[] }>(
        storeAdmin,
        `${storeUrl}/reviews`,
      )
    ).data[0].reply;

  await page.goto(`/en/orders/reviews?organization=${slug}`);
  const row = page.getByRole("row").filter({ hasText: comment });
  const replying = await openFromRow(page, row, "Reply");
  await expect(replying.getByText(comment)).toBeVisible();
  const text = `Thanks ${slug}`;
  await replying
    .getByRole("textbox", { name: "Reply from the store" })
    .fill(text);
  await replying.getByRole("button", { name: "Confirm" }).click();
  await expect(
    page.getByText(`Replied to the feedback on order ${orderNumber}`),
  ).toBeVisible();
  expect(await reply()).toBe(text);
  expect(await readMail(customerEmail, new RegExp(`(${text})`))).toBe(text);

  const editing = await openFromRow(page, row, "Edit reply");
  await editing
    .getByRole("textbox", { name: "Reply from the store" })
    .fill("See you soon");
  await editing.getByRole("button", { name: "Confirm" }).click();
  await expect(editing).toBeHidden();
  expect(await reply()).toBe("See you soon");

  await openFromRow(page, row, "Delete reply");
  await confirmDialog(page, "Delete reply");
  await expect(
    page.getByText(`Deleted the reply to the feedback on order ${orderNumber}`),
  ).toBeVisible();
  expect(await reply()).toBeNull();
});
