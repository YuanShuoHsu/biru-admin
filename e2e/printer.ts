import { createHash, randomBytes } from "node:crypto";

import { API_URL } from "./catalogItems";

const PRINT_PATH = "/api/printers/server-direct-print";

const md5 = (value: string) => createHash("md5").update(value).digest("hex");

// 扮演 Epson 印表機來拉一次工作，回傳要它印的 XML；沒有工作時是空字串
export const pollPrinter = async ({
  password,
  username,
}: {
  password: string;
  username: string;
}): Promise<string> => {
  const poll = (headers?: HeadersInit) =>
    fetch(`${API_URL}${PRINT_PATH}`, {
      body: new URLSearchParams({ ConnectionType: "GetRequest" }),
      headers,
      method: "POST",
    });

  const challenge = (await poll()).headers.get("www-authenticate") ?? "";
  const [, realm = ""] = /realm="([^"]+)"/.exec(challenge) ?? [];
  const [, nonce = ""] = /nonce="([^"]+)"/.exec(challenge) ?? [];
  const cnonce = randomBytes(8).toString("hex");
  const nc = "00000001";
  const response = md5(
    `${md5(`${username}:${realm}:${password}`)}:${nonce}:${nc}:${cnonce}:auth:${md5(`POST:${PRINT_PATH}`)}`,
  );

  const polled = await poll({
    Authorization: `Digest username="${username}", realm="${realm}", nonce="${nonce}", uri="${PRINT_PATH}", qop=auth, nc=${nc}, cnonce="${cnonce}", response="${response}"`,
  });
  if (!polled.ok) throw new Error(`printer poll failed: ${polled.status}`);

  return polled.text();
};

const LABEL_PRINTER_URL = `${API_URL}/api/printers/cloudprnt`;

// 扮演 Star 標籤機輪詢一次，回傳要它來拿的工作
export const pollLabelPrinter = async (
  { password, username }: { password: string; username: string },
  statusCode = "200%20OK",
) => {
  const headers = {
    Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`,
  };
  const polled = await fetch(LABEL_PRINTER_URL, {
    body: JSON.stringify({ printerMAC: "00:11:e5:06:04:ff", statusCode }),
    headers: { ...headers, "Content-Type": "application/json" },
    method: "POST",
  });
  if (!polled.ok) throw new Error(`label poll failed: ${polled.status}`);
  const { jobToken } = (await polled.json()) as { jobToken?: string };
  if (!jobToken) return null;

  return async () => {
    const image = await fetch(
      `${LABEL_PRINTER_URL}?${new URLSearchParams({ token: jobToken, type: "image/png" })}`,
      { headers },
    );
    if (!image.ok) throw new Error(`label download failed: ${image.status}`);
    await image.arrayBuffer();
    await fetch(
      `${LABEL_PRINTER_URL}?${new URLSearchParams({ code: "OK", token: jobToken })}`,
      { headers, method: "DELETE" },
    );
  };
};
