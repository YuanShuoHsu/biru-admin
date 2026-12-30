"use client";

import useSWRImmutable from "swr/immutable";

import { useSession } from "@/hooks/useSession";

import type { ReferralOffer } from "@/types/referrals";

export const useReferralOffer = () => {
  const session = useSession();

  const { data } = useSWRImmutable<ReferralOffer>(
    session ? "/api/referrals" : null,
    { onError: () => {} },
  );

  return data?.coupon ?? null;
};
