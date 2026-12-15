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

import { routing } from "@/i18n/routing";

import { toFetchError } from "@/utils/errors";
import {
  assignTwoFactorSettings,
  isTwoFactorRequired,
} from "@/utils/storefront";

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_NEST_URL,
  fetchOptions: {
    onRequest: ({ headers }) => {
      if (typeof document !== "undefined" && !headers.has("Accept-Language"))
        headers.set("Accept-Language", document.documentElement.lang);
    },
    // proxy 也 import 這個 client，不能帶入 next-intl/server；伺服器端由 utils/session.ts 導向
    onError: ({ error }) => {
      if (
        typeof window !== "undefined" &&
        isTwoFactorRequired(toFetchError(error))
      )
        assignTwoFactorSettings();
    },
  },
  plugins: [
    adminClient(),
    inferAdditionalFields({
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
