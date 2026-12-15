// https://swr.vercel.app/docs/mutation
// https://swr.vercel.app/docs/error-handling
// https://github.com/vercel/swr/discussions/939
// https://github.com/vercel/swr/blob/main/examples/basic-typescript/libs/fetch.ts

import { redirect, unstable_rethrow } from "next/navigation";
import { getLocale } from "next-intl/server";

import { getHref } from "@/utils/href";
import { storefrontHref } from "@/utils/storefront";

interface ErrorInfo {
  message: string;
  code?: string;
  documentation_url?: string;
  id?: string;
}

export interface FetchError extends Error {
  info?: ErrorInfo;
  status?: number;
}

const BASE_URL = process.env.NEXT_PUBLIC_NEST_URL;

const resolveUrl = (input: RequestInfo) => {
  const url = String(input);
  const isAbsolute = /^https?:\/\//i.test(url);
  if (isAbsolute) return url;

  return `${BASE_URL}${url}`;
};

const TWO_FACTOR_REQUIRED_CODES = new Set([
  "twoFactorRequired",
  "TWO_FACTOR_REQUIRED",
]);

const TWO_FACTOR_SETTINGS_HREF = getHref("/auth/settings", {
  reason: "twoFactorRequired",
});

// https://nextjs.org/docs/app/api-reference/functions/redirect
// 後台 API 只接受通過兩步驟驗證的 session，兩步驟驗證只能在前台的帳號設定啟用
export const redirectIfTwoFactorRequired = async (error: FetchError) => {
  if (
    error.status !== 403 ||
    !TWO_FACTOR_REQUIRED_CODES.has(error.info?.code ?? "")
  )
    return;

  if (typeof window === "undefined")
    redirect(storefrontHref(await getLocale(), TWO_FACTOR_SETTINGS_HREF));

  window.location.assign(
    storefrontHref(document.documentElement.lang, TWO_FACTOR_SETTINGS_HREF),
  );
};

export const fetcher = async <T = unknown>(
  input: RequestInfo,
  init?: RequestInit,
): Promise<T> => {
  const url = resolveUrl(input);

  const headers = new Headers(init?.headers);
  if (typeof document !== "undefined" && !headers.has("Accept-Language"))
    headers.set("Accept-Language", document.documentElement.lang);

  const isBrowser = typeof window !== "undefined";
  const res = await fetch(url, {
    ...(isBrowser && { credentials: "include" }),
    ...init,
    headers,
  });

  const contentType = res.headers.get("content-type") || "";

  let data;
  if (contentType.includes("application/json")) {
    try {
      data = await res.json();
    } catch {
      data = { message: "Failed to parse JSON response." };
    }
  } else {
    const text = await res.text();
    data = res.ok && !text ? null : { message: text };
  }

  if (!res.ok) {
    const error: FetchError = new Error(
      data.message || "An error occurred while fetching the data.",
    );

    error.info = data;
    error.status = res.status;
    await redirectIfTwoFactorRequired(error);
    throw error;
  }

  return data;
};

export type FetchResult<T> =
  | { data: T; error?: undefined }
  | { data?: undefined; error: FetchError };

// https://nextjs.org/docs/app/getting-started/error-handling#server-components
export const settle = async <T>(
  promise: Promise<T>,
): Promise<FetchResult<T>> => {
  try {
    return { data: await promise };
  } catch (error) {
    unstable_rethrow(error);

    return { error: error as FetchError };
  }
};

// 帶資源 id 的端點在資源不存在時，RolesGuard 查不到所屬店家會先回 403，到不了 404
export const isMissingResource = (error?: FetchError) =>
  error?.status === 403 || error?.status === 404;

export const sendRequest =
  <TRes = unknown, TReq = void>(init?: RequestInit) =>
  async (url: string, { arg }: { arg?: TReq } = {}): Promise<TRes> =>
    fetcher<TRes>(url, {
      ...(arg !== undefined && { body: JSON.stringify(arg) }),
      method: "POST",
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
