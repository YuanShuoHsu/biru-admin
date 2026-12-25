import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import type { PrepaidPlan, PrepaidReport } from "@/types/prepaid";

import { storageStateOf } from "./auth";
import { confirmDialog, fillLocalizedText, rowOf } from "./dialogs";

const API_URL = process.env.NEXT_PUBLIC_NEST_URL ?? "http://localhost:3001";
const PLANS_URL = `${API_URL}/api/prepaid-plans`;

test.describe("as a platform admin", () => {
  test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

  test("creates a voucher plan, then edits and deletes it", async ({
    page,
  }) => {
    test.slow();

    const name = `E2E plan ${randomUUID().slice(0, 8)}`;
    const findPlan = async () => {
      const response = await page.request.get(PLANS_URL);
      const { data } = (await response.json()) as { data: PrepaidPlan[] };

      return data.find((plan) => plan.name.en === name);
    };

    await page.goto("/en/prepaid/plans");
    await test.step("create", async () => {
      const dialog = page.getByRole("dialog", { name: "Create plan" });
      // 水合前按下去不會有反應
      await expect(async () => {
        if (!(await dialog.isVisible()))
          await page
            .getByRole("button", { name: "Create plan" })
            .click({ timeout: 1_000 });
        await expect(dialog).toBeVisible({ timeout: 1_000 });
      }).toPass();
      await dialog.getByRole("combobox", { name: "Item" }).fill("Latte");
      await page.getByRole("option", { name: "Latte", exact: true }).click();
      await fillLocalizedText(dialog, "Plan name", name);
      await dialog
        .getByRole("textbox", { name: "Price per voucher" })
        .fill("90");
      await confirmDialog(page, "Create plan");

      await expect(rowOf(page, name)).toBeVisible();
      await expect.poll(findPlan).toMatchObject({
        catalogItem: { name: { en: "Latte" } },
        giftQuantity: 1,
        isActive: true,
        paidQuantity: 5,
        unitPrice: "90.00",
      });
    });

    await test.step("stop selling", async () => {
      await rowOf(page, name)
        .getByRole("button", { name: "Edit plan" })
        .click();
      const dialog = page.getByRole("dialog", { name: "Edit plan" });
      await expect(
        dialog.getByRole("combobox", { name: "Item" }),
      ).toBeDisabled();
      await dialog.getByRole("switch", { name: "On sale" }).click();
      await confirmDialog(page, "Edit plan");

      await expect.poll(findPlan).toMatchObject({ isActive: false });
    });

    await test.step("delete", async () => {
      await rowOf(page, name)
        .getByRole("button", { name: "Delete plan" })
        .click();
      await confirmDialog(page, "Delete plan");

      await expect(rowOf(page, name)).toBeHidden();
      expect(await findPlan()).toBeUndefined();
    });
  });

  test("reads the unused vouchers from the monthly report", async ({
    page,
  }) => {
    await page.goto("/en/prepaid/reports");

    const response = await page.request.get(`${API_URL}/api/prepaid-reports`, {
      params: {
        month: new Date()
          .toLocaleDateString("sv", { timeZone: "Asia/Taipei" })
          .slice(0, 7),
      },
    });
    const { total } = (await response.json()) as PrepaidReport;
    expect(total.outstandingQuantity).toBeGreaterThan(0);
    await expect(
      page.getByText(
        `all stores: ${total.outstandingQuantity.toLocaleString("en")}, worth ${total.outstandingAmount.toLocaleString("en")}`,
      ),
    ).toBeVisible();

    // 其他測試也會開店，門市多到要分頁
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page
      .getByPlaceholder("Please enter your search keywords")
      .fill("E2E Store");
    await expect(rowOf(page, "E2E Store")).toBeVisible();
  });
});

test.describe("as store staff", () => {
  test.use({ storageState: storageStateOf("MEMBER") });

  test("finds a member's vouchers and previews the refund", async ({
    page,
  }) => {
    await page.goto(
      `/en/orders/prepaid?${new URLSearchParams({ quickFilterValue: "E2EPREPAID" })}`,
    );

    const row = page.getByRole("row", { name: "Latte prepaid 5 + 1" });
    await row.getByRole("button", { name: "Voucher details" }).click();
    const tickets = page.getByRole("dialog", { name: "Voucher details" });
    await expect(tickets.getByText("No. E2E00050")).toBeVisible();
    await tickets.getByRole("button", { name: "Cancel" }).click();
    await expect(tickets).toBeHidden();

    await row.getByRole("button", { name: "Refund vouchers" }).click();
    const refund = page.getByRole("dialog", { name: "Refund vouchers" });
    await expect(refund.getByText("Refund amount (50 vouchers)")).toBeVisible();
    // 退款會真的呼叫綠界，只確認沒選原因時送不出去
    await refund.getByRole("button", { name: "Confirm" }).click();
    await expect(
      refund.getByRole("combobox", { name: "Refund reason" }),
    ).toHaveAttribute("aria-invalid", "true");
    await refund.getByRole("button", { name: "Cancel" }).click();
    await expect(refund).toBeHidden();
  });
});
