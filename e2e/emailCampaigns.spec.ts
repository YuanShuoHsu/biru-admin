import { type APIRequestContext, expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import type {
  EmailCampaign,
  EmailCampaignAudience,
  EmailCampaignListResponse,
} from "@/types/emailCampaigns";

import { storageStateOf } from "./auth";
import { API_URL, getJson } from "./catalogItems";
import {
  confirmDialog,
  fillDate,
  fillTime,
  openDialog,
  openRowDialog,
  rowOf,
} from "./dialogs";
import { addDays, dateDigits, today } from "./staff";

const CAMPAIGNS_URL = `${API_URL}/api/email-campaigns`;

const findCampaign = async (
  request: APIRequestContext,
  subject: string,
): Promise<EmailCampaign | undefined> =>
  (await getJson<EmailCampaignListResponse>(request, CAMPAIGNS_URL)).data.find(
    (campaign) => campaign.subject["zh-TW"] === subject,
  );

test.describe("as a platform admin", () => {
  test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

  test("drafts a campaign, previews it, schedules it, cancels the schedule and deletes it", async ({
    page,
  }) => {
    test.slow();

    const subject = `E2E 開幕通知 ${randomUUID().slice(0, 8)}`;
    await page.goto("/en/email-campaigns");

    await test.step("draft", async () => {
      const dialog = await openDialog(page, "New campaign");
      await dialog.getByRole("button", { name: "Confirm" }).click();
      await expect(dialog.getByText(/^Required\./)).toHaveCount(2);

      await dialog.getByRole("textbox", { name: "Subject" }).fill(subject);
      await dialog
        .getByRole("textbox", { name: "Body" })
        .fill("新門市開幕了\n歡迎來喝咖啡");
      await dialog.getByRole("textbox", { name: "Button text" }).fill("看菜單");
      await dialog
        .getByRole("textbox", { name: "Button link" })
        .fill("https://example.com");
      await expect(dialog.getByText(/^Enter a storefront path/)).toBeVisible();
      await dialog
        .getByRole("textbox", { name: "Button link" })
        .fill("/order/pickup/e2e-store");
      await confirmDialog(page, "New campaign");

      await expect(rowOf(page, subject)).toContainText("Draft");
      expect(await findCampaign(page.request, subject)).toMatchObject({
        actionPath: "/order/pickup/e2e-store",
        status: "draft",
      });
    });

    await test.step("preview", async () => {
      const dialog = await openRowDialog(page, subject, "Preview");
      await expect(dialog.getByText("歡迎來喝咖啡")).toBeVisible();
      await expect(
        dialog.getByRole("link", { name: "看菜單" }),
      ).toHaveAttribute("href", /\/zh-TW\/order\/pickup\/e2e-store$/);
      await dialog.getByRole("tab", { name: "Japanese" }).click();
      await expect(
        dialog.getByText(/the Traditional Chinese version is sent/),
      ).toBeVisible();
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await expect(dialog).toBeHidden();
    });

    await test.step("schedule", async () => {
      const { recipients } = await getJson<EmailCampaignAudience>(
        page.request,
        `${CAMPAIGNS_URL}/audience`,
      );
      const dialog = await openRowDialog(page, subject, "Send campaign");
      await fillDate(page, dialog, "Send at", dateDigits(addDays(today(), 7)));
      await fillTime(page, dialog, "Send at", "1000");
      const confirmation = dialog.getByRole("textbox", {
        name: /^Type the number of recipients/,
      });
      await confirmation.fill(String(recipients + 1));
      await dialog.getByRole("button", { name: "Confirm" }).click();
      await expect(confirmation).toHaveAttribute("aria-invalid", "true");

      const expected = await confirmation.evaluate(
        (input) =>
          (input as HTMLInputElement).labels?.[0].textContent.match(/\d+/)?.[0],
      );
      await confirmation.fill(expected ?? "");
      await confirmDialog(page, "Send campaign");
      await expect(rowOf(page, subject)).toContainText("Scheduled");
    });

    await test.step("cancel the schedule", async () => {
      await openRowDialog(page, subject, "Cancel schedule");
      await confirmDialog(page, "Cancel schedule");
      await expect(rowOf(page, subject)).toContainText("Draft");
    });

    await test.step("delete", async () => {
      await openRowDialog(page, subject, "Delete draft");
      await confirmDialog(page, "Delete draft");
      await expect(rowOf(page, subject)).toHaveCount(0);
      expect(await findCampaign(page.request, subject)).toBeUndefined();
    });
  });

  test("stops a campaign while it is being sent", async ({
    page,
  }, testInfo) => {
    // 測試環境不跑排程，寄到一半的信由 biru-api 的 scripts/seed-e2e.ts 建立
    const subject = `E2E sending ${testInfo.project.name}-${testInfo.retry}`;
    await page.goto("/en/email-campaigns");
    const campaign = rowOf(page, subject);
    await expect(campaign).toContainText("Sending");
    await expect(campaign).toContainText(/1 of \d+ sent/);

    await openRowDialog(page, subject, "Stop sending");
    await confirmDialog(page, "Stop sending");
    await expect(campaign).toContainText("Stopped");
    await expect(
      campaign.getByRole("button", { name: "Stop sending" }),
    ).toHaveCount(0);

    const stopped = await findCampaign(page.request, subject);
    expect(stopped).toMatchObject({
      deliveries: { sent: 1 },
      status: "cancelled",
    });
    expect(stopped?.deliveries.total).toBeGreaterThan(1);
  });
});

test.describe("as a store owner", () => {
  test.use({ storageState: storageStateOf("OWNER") });

  test("cannot open member emails", async ({ page }) => {
    await page.goto("/en/email-campaigns");
    await expect(
      page.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
    expect((await page.request.get(CAMPAIGNS_URL)).status()).toBe(403);
  });
});
