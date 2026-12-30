import {
  type APIRequestContext,
  type Locator,
  expect,
  test,
} from "@playwright/test";
import { randomUUID } from "node:crypto";

import type {
  EmailCampaign,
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

const confirmationOf = (dialog: Locator) =>
  dialog.getByRole("textbox", { name: /^Type the number of recipients/ });

// 其他測試會同時增加訂閱的會員，以對話框顯示的人數為準
const recipientsOf = async (dialog: Locator) =>
  Number(
    await confirmationOf(dialog).evaluate(
      (input) =>
        (input as HTMLInputElement).labels?.[0].textContent.match(/\d+/)?.[0],
    ),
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
      const dialog = await openRowDialog(page, subject, "Send campaign");
      await fillDate(page, dialog, "Send at", dateDigits(addDays(today(), 7)));
      await fillTime(page, dialog, "Send at", "1000");
      const recipients = await recipientsOf(dialog);
      const confirmation = confirmationOf(dialog);
      await confirmation.fill(String(recipients + 1));
      await dialog.getByRole("button", { name: "Confirm" }).click();
      await expect(confirmation).toHaveAttribute("aria-invalid", "true");

      await confirmation.fill(String(recipients));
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

  // e2e.yml 把每日上限設成 1 封，訂閱的會員有 3 位，所以會停在寄到一半
  test("stops a campaign while it is being sent", async ({
    page,
    playwright,
  }) => {
    test.slow();

    for (const role of ["OWNER", "ADMIN", "MEMBER"] as const) {
      const member = await playwright.request.newContext({
        extraHTTPHeaders: { origin: "http://localhost:3002" },
        storageState: storageStateOf(role),
      });
      const subscribed = await member.post(`${API_URL}/api/auth/update-user`, {
        data: { emailSubscribed: true },
      });
      expect(subscribed.ok(), await subscribed.text()).toBe(true);
      await member.dispose();
    }

    const subject = `E2E 停止寄送 ${randomUUID().slice(0, 8)}`;
    await page.goto("/en/email-campaigns");
    const draft = await openDialog(page, "New campaign");
    await draft.getByRole("textbox", { name: "Subject" }).fill(subject);
    await draft.getByRole("textbox", { name: "Body" }).fill("新門市開幕了");
    await confirmDialog(page, "New campaign");

    const dialog = await openRowDialog(page, subject, "Send campaign");
    await confirmationOf(dialog).fill(String(await recipientsOf(dialog)));
    await confirmDialog(page, "Send campaign");
    // 每分鐘的排程開始寄之後，畫面自己更新
    await expect(rowOf(page, subject)).toContainText("Sending", {
      timeout: 100_000,
    });
    await expect(rowOf(page, subject)).toContainText(/[01] of \d+ sent/);

    await openRowDialog(page, subject, "Stop sending");
    await confirmDialog(page, "Stop sending");
    await expect(rowOf(page, subject)).toContainText("Stopped");
    await expect(
      rowOf(page, subject).getByRole("button", { name: "Stop sending" }),
    ).toHaveCount(0);
    const stopped = await findCampaign(page.request, subject);
    expect(stopped?.status).toBe("cancelled");
    expect(stopped?.deliveries.total).toBeGreaterThanOrEqual(3);
    expect(stopped?.deliveries.sent).toBeLessThanOrEqual(1);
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
