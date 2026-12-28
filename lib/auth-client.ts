import {
  adminClient,
  inferAdditionalFields,
  multiSessionClient,
  organizationClient,
  twoFactorClient,
} from "better-auth/client/plugins";
import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/react";

import { ac, admin, member, owner } from "./permissions";

import {
  networkErrorMessages,
  serverErrorMessages,
  tooManyRequestsMessages,
} from "@/constants/errors";

import { type Locale, routing } from "@/i18n/routing";

import { toFetchError } from "@/utils/errors";
import { assignTwoFactor, isTwoFactorRequired } from "@/utils/storefront";

// https://better-auth.com/docs/concepts/rate-limit#handling-rate-limit-errors
const localizeRateLimit = async (response: Response) => {
  if (response.status !== 429) return response;

  // 帳號暫時鎖定也是 429，但帶 code 且後端已翻譯；只有限流的回應沒有 code
  const body = await response
    .clone()
    .json()
    .catch(() => null);
  if (body?.code) return response;

  return Response.json(
    {
      code: "TOO_MANY_REQUESTS",
      message: tooManyRequestsMessages[document.documentElement.lang as Locale],
    },
    { status: response.status, statusText: response.statusText },
  );
};

// better-auth 遇到未預期的錯誤時回沒有 body 的 500
const localizeServerError = async (response: Response) => {
  if (response.status < 500) return response;

  const body = await response
    .clone()
    .json()
    .catch(() => null);
  if (body?.message) return response;

  return Response.json(
    {
      code: "INTERNAL_SERVER_ERROR",
      message: serverErrorMessages[document.documentElement.lang as Locale],
    },
    { status: response.status, statusText: response.statusText },
  );
};

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_NEST_URL,
  fetchOptions: {
    // better-fetch 在 fetch 失敗時直接丟出，不會呼叫 onError；伺服器端要維持丟出，否則連不上 API 會被當成沒登入
    customFetchImpl: async (input, init) => {
      try {
        const response = await fetch(input, init);
        if (typeof window === "undefined") return response;

        return await localizeServerError(await localizeRateLimit(response));
      } catch (error) {
        if (typeof window === "undefined" || init?.signal?.aborted) throw error;

        return Response.json(
          {
            code: "NETWORK_ERROR",
            message:
              networkErrorMessages[document.documentElement.lang as Locale],
          },
          { status: 503 },
        );
      }
    },
    onRequest: ({ headers }) => {
      if (typeof document !== "undefined" && !headers.has("Accept-Language"))
        headers.set("Accept-Language", document.documentElement.lang);
    },
    // 瀏覽器也 import 這個 client，不能帶入 next-intl/server；伺服器端由 utils/session.ts 導向
    onError: ({ error }) => {
      if (
        typeof window !== "undefined" &&
        isTwoFactorRequired(toFetchError(error))
      )
        assignTwoFactor();
    },
  },
  plugins: [
    adminClient(),
    inferAdditionalFields({
      session: {
        loginMethod: {
          type: "string",
          required: false,
          input: false,
        },
      },
      user: {
        bio: {
          type: "string",
          required: false,
        },
        birthDate: {
          type: "date",
          required: false,
        },
        emailSubscribed: {
          type: "boolean",
          required: true,
          defaultValue: false,
        },
        firstName: {
          type: "string",
          required: true,
        },
        lang: {
          type: [...routing.locales],
          required: true,
          defaultValue: routing.defaultLocale,
        },
        lastName: {
          type: "string",
          required: false,
        },
        nameModerationStatus: {
          type: ["pending", "passed", "rejected"],
          required: true,
          defaultValue: "pending",
          input: false,
        },
        phoneNumber: {
          type: "string",
          required: false,
        },
        phoneNumberVerified: {
          type: "boolean",
          required: true,
          defaultValue: false,
          input: false,
        },
      },
    }),
    multiSessionClient(),
    organizationClient({
      ac,
      roles: { owner, admin, member },
      teams: { enabled: true },
      schema: {
        member: {
          additionalFields: {
            showcase: { type: "boolean", required: false, input: false },
            joinedAsPlatformAdmin: {
              type: "boolean",
              required: false,
              input: false,
            },
          },
        },
        organization: {
          additionalFields: {
            // https://schema.org/PostalAddress
            addressCountry: {
              type: "string",
              required: true,
            },
            addressLocality: { type: "string", required: true },
            addressRegion: { type: "string", required: true },
            extendedAddress: { type: "string", required: false },
            postOfficeBoxNumber: { type: "string", required: false },
            postalCode: { type: "string", required: false },
            streetAddress: { type: "string", required: true },

            // https://schema.org/LocalBusiness
            hasMap: { type: "string", required: false },
            openingHours: { type: "string", required: false },
            telephone: { type: "string", required: false },

            currency: { type: "string", required: false },

            closedAt: { type: "date", required: false, input: false },

            dineInTableCount: { type: "number", required: false },
          },
        },
      },
    }),
    passkeyClient(),
    twoFactorClient(),
  ],
});
