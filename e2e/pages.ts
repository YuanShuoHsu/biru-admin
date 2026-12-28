import { type Page, expect } from "@playwright/test";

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
      .poll(() => received.some((frame) => /43\/menus,\d+\[true\]/.test(frame)))
      .toBe(true);
};
