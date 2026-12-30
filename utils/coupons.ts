import { cache } from "react";

import { fetcher } from "./fetcher";

import { MAX_PAGE_SIZE } from "@/constants/pagination";

import { type GridQuery, getGridSearchParams } from "@/utils/dataGrid";

import type {
  Coupon,
  CouponFilterField,
  CouponListResponse,
  CouponRecipientFilterField,
  CouponRecipientListResponse,
  CouponRecipientSortField,
  CouponSortField,
} from "@/types/coupons";

interface GetCouponsQuery
  extends GridQuery<CouponFilterField, CouponSortField> {
  organizationSlug?: string;
}

type GetCouponRecipientsQuery = GridQuery<
  CouponRecipientFilterField,
  CouponRecipientSortField
>;

export const getCouponsPath = (organizationSlug?: string) =>
  organizationSlug
    ? `/api/organizations/${organizationSlug}/coupons`
    : "/api/coupons";

export const fetchAllCoupons = async (path: string) => {
  const fetchPage = (page: number) =>
    fetcher<CouponListResponse>(
      `${path}?limit=${MAX_PAGE_SIZE}&offset=${(page - 1) * MAX_PAGE_SIZE}`,
    );
  const { data, total } = await fetchPage(1);
  const rest = await Promise.all(
    Array.from(
      { length: Math.max(Math.ceil(total / MAX_PAGE_SIZE) - 1, 0) },
      (_, index) => fetchPage(index + 2),
    ),
  );

  return [data, ...rest.map((page) => page.data)].flat();
};

export const getCoupons = cache(
  async (
    locale: string,
    { organizationSlug, ...query }: GetCouponsQuery = {},
    init?: RequestInit,
  ) => {
    const params = getGridSearchParams(query);
    params.set("lang", locale);

    const result = await fetcher<CouponListResponse>(
      `${getCouponsPath(organizationSlug)}?${params.toString()}`,
      init,
    );

    return {
      coupons: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getCoupon = cache((couponId: string, init?: RequestInit) =>
  fetcher<Coupon>(`/api/coupons/${couponId}`, init),
);

export const getCouponRecipients = cache(
  async (
    couponId: string,
    query: GetCouponRecipientsQuery = {},
    init?: RequestInit,
  ) => {
    const params = getGridSearchParams(query);

    const result = await fetcher<CouponRecipientListResponse>(
      `/api/coupons/${couponId}/recipients?${params.toString()}`,
      init,
    );

    return {
      recipients: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

// 這些券由系統或合作對象管理，後端不接受在優惠券頁自訂或修改
export const isManagedElsewhere = (issueTrigger: string | null | undefined) =>
  issueTrigger === "memberTier" ||
  issueTrigger === "ownCup" ||
  issueTrigger === "partner";
