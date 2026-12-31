import { type Page, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

export const expectNoErrorScreen = async (page: Page) => {
  await expect(page.getByText("Failed to load")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toHaveCount(0);
};

// 開頁前呼叫
export const receivedSocketFrames = (page: Page) => {
  const received: string[] = [];
  page.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      received.push(String(payload));
    }),
  );
  page.on("response", async (response) => {
    if (response.url().includes("/socket.io/"))
      received.push(await response.text().catch(() => ""));
  });

  return received;
};

// 開頁前呼叫；回傳的函式等到即時更新連線加入門市為止
// https://socket.io/docs/v4/socket-io-protocol/#acknowledgement
export const joinsMenuSocket = (page: Page) => {
  const received = receivedSocketFrames(page);

  return () =>
    expect
      .poll(
        () => received.some((frame) => /43\/menus,\d+\[true\]/.test(frame)),
        { timeout: 15_000 },
      )
      .toBe(true);
};

export const navLink = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Main menu" })
    .getByRole("link", { name, exact: true });

export const openDrawer = async (page: Page) => {
  // hydration 前點開啟按鈕不會有反應，所以重點到選單出現為止
  const navigation = page.getByRole("navigation", { name: "Main menu" });
  await expect(async () => {
    if (!(await navigation.isVisible()))
      await page
        .getByRole("button", { name: "Open menu" })
        .click({ timeout: 1_000 });
    await expect(navigation).toBeVisible({ timeout: 1_000 });
  }).toPass();
};

export const openNavGroup = async (page: Page, group: string, link: string) => {
  // 電腦版選單 hydration 前就看得到，那時點分組不會展開，所以重點到連結出現為止
  await expect(async () => {
    if (!(await navLink(page, link).isVisible()))
      await page
        .getByRole("button", { name: group, exact: true })
        .click({ timeout: 1_000 });
    await expect(navLink(page, link)).toBeVisible({ timeout: 1_000 });
  }).toPass();
};

export const openPending = (page: Page, organizationSlug: string) =>
  page.goto(`/en/attendance/pending?organization=${organizationSlug}`);

export const pendingItemOf = (page: Page, card: string, employeeName: string) =>
  page
    .getByRole("list", { name: card, exact: true })
    .getByRole("listitem")
    .filter({ hasText: employeeName });

export const openEmployee = async (
  page: Page,
  organizationSlug: string,
  name: string,
) => {
  await page.goto(
    `/en/attendance/settings/employees?organization=${organizationSlug}`,
  );
  await page.getByRole("link", { exact: true, name }).click();
  await expect(page.getByRole("heading", { exact: true, name })).toBeVisible();
};

// 收合的區塊；剛開頁時按鈕可能還沒接上事件，沒展開就再按一次
export const expandSection = async (page: Page, title: string) => {
  const section = page.getByRole("button", { name: new RegExp(`^${title}`) });
  await expect(async () => {
    if ((await section.getAttribute("aria-expanded")) !== "true")
      await section.click({ timeout: 1_000 });
    await expect(section).toHaveAttribute("aria-expanded", "true", {
      timeout: 1_000,
    });
  }).toPass();
};

export const exportCsv = async (page: Page) => {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export CSV" }).click(),
  ]);

  return (await readFile(await download.path(), "utf8")).trim().split(/\r?\n/);
};

export const openDeletedRecords = (page: Page, storeName: string) =>
  page.goto(
    `/en/deleted-records?${new URLSearchParams({
      filterField: "organizationName",
      filterOperator: "equals",
      filterValue: storeName,
    })}`,
  );
