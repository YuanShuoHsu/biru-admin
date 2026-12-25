"use client";

import { useTranslations } from "next-intl";

import ReferralSettingDialog, {
  REFERRAL_SETTING_FORM_ID,
} from "../ReferralSettingDialog";

import DetailsCard from "@/components/DetailsCard";

import { Alert, Chip, Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { ReferralSetting as ReferralSettingType } from "@/types/reports";

interface ReferralSettingProps {
  setting: ReferralSettingType;
}

const ReferralSetting = ({ setting }: ReferralSettingProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tReports = useTranslations("reports");

  const {
    isEnabled,
    monthlyRewardLimit,
    referredCoupon,
    referrerCoupon,
    referrerPoints,
  } = setting;

  const unavailableCodes = [referredCoupon, referrerCoupon].flatMap((coupon) =>
    coupon && !coupon.issuable ? coupon.code : [],
  );

  const handleUpdate = () =>
    setDialog({
      content: <ReferralSettingDialog setting={setting} />,
      formId: REFERRAL_SETTING_FORM_ID,
      open: true,
      title: tReports("referrals.setting.update.title"),
    });

  return (
    <>
      <Typography component="h2" variant="h6">
        {tReports("referrals.setting.label")}
      </Typography>
      {isEnabled && unavailableCodes.length > 0 && (
        <Alert severity="warning">
          {tReports("referrals.setting.unavailable", {
            codes: unavailableCodes.join(tCommon("delimiter")),
          })}
        </Alert>
      )}
      <DetailsCard
        action={{
          label: tReports("referrals.setting.update.title"),
          onClick: handleUpdate,
        }}
        items={[
          {
            key: "isEnabled",
            label: tReports("referrals.setting.status.label"),
            value: (
              <Chip
                color={isEnabled ? "success" : "default"}
                label={tReports(
                  `referrals.setting.status.${isEnabled ? "on" : "off"}`,
                )}
                size="small"
                variant="outlined"
              />
            ),
          },
          ...(referredCoupon
            ? [
                {
                  key: "referredCoupon",
                  label: tReports("referrals.setting.referredCoupon.label"),
                  value: referredCoupon.code,
                },
                {
                  key: "referrerReward",
                  label: tReports("referrals.setting.referrerReward"),
                  value:
                    referrerCoupon?.code ??
                    tReports("customerRewards.points.value", {
                      points: referrerPoints ?? 0,
                    }),
                },
                {
                  key: "monthlyRewardLimit",
                  label: tReports("referrals.setting.monthlyRewardLimit.label"),
                  value: tReports(
                    "referrals.setting.monthlyRewardLimit.value",
                    {
                      count: monthlyRewardLimit,
                    },
                  ),
                },
              ]
            : []),
        ]}
      />
    </>
  );
};

export default ReferralSetting;
