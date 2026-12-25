"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import {
  MONTHLY_REWARD_LIMIT_MAX,
  type ReferralSettingForm,
  useReferralSettingFormSchema,
} from "./definitions";

import PrizeFields from "../../PrizeFields";

import FormBox from "@/components/FormBox";
import NumberField from "@/components/NumberField";

import { zodResolver } from "@hookform/resolvers/zod";

import { useRouter } from "@/i18n/navigation";

import {
  FormControl,
  FormControlLabel,
  FormHelperText,
  MenuItem,
  Switch,
  TextField,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { CouponListResponse } from "@/types/coupons";
import type {
  ReferralSetting,
  UpdateReferralSettingDto,
} from "@/types/reports";

import { fetchAllCoupons, getCouponsPath } from "@/utils/coupons";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const REFERRAL_SETTING_FORM_ID = "referral-setting-form";

type CouponRow = CouponListResponse["data"][number];

const isReferredCoupon = ({
  grantable,
  isClaimable,
  isPublic,
  issueTrigger,
  newCustomerOnly,
  pointsCost,
}: CouponRow) =>
  grantable &&
  newCustomerOnly &&
  !isClaimable &&
  !isPublic &&
  !issueTrigger &&
  !pointsCost;

const isRewardCoupon = ({ grantable, newCustomerOnly }: CouponRow) =>
  grantable && !newCustomerOnly;

interface ReferralSettingDialogProps {
  setting: ReferralSetting;
}

const ReferralSettingDialog = ({
  setting: {
    isEnabled,
    monthlyRewardLimit,
    referredCoupon,
    referrerCoupon,
    referrerPoints,
  },
}: ReferralSettingDialogProps) => {
  const router = useRouter();

  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tReports = useTranslations("reports");

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<ReferralSettingForm>({
    defaultValues: {
      isEnabled: isEnabled || !referredCoupon,
      monthlyRewardLimit,
      referredCouponId: referredCoupon?.id ?? "",
      reward: {
        couponId: referrerCoupon?.id ?? "",
        points: referrerPoints,
        type: referrerCoupon ? "coupon" : "points",
      },
    },
    resolver: zodResolver(useReferralSettingFormSchema()),
  });

  const values = useWatch({ control }) as ReferralSettingForm;

  const { data: coupons = [], isLoading } = useSWR(
    getCouponsPath(),
    fetchAllCoupons,
  );
  const optionsOf = (
    saved: ReferralSetting["referredCoupon"],
    isSelectable: (coupon: CouponRow) => boolean,
  ) =>
    [
      ...new Map([
        ...(saved ? [[saved.id, saved.code] as const] : []),
        ...coupons
          .filter(isSelectable)
          .map(({ code, id }) => [id, code] as const),
      ]),
    ].map(([id, code]) => ({ code, id }));
  const referredOptions = optionsOf(referredCoupon, isReferredCoupon);

  const onSubmit = handleSubmit(async (form) => {
    try {
      setDialog({ confirmLoading: true });

      const { couponId, points, type } = form.reward;
      await fetcher<ReferralSetting>("/api/referral-settings", {
        body: JSON.stringify({
          isEnabled: form.isEnabled,
          monthlyRewardLimit: Number(form.monthlyRewardLimit),
          referredCouponId: form.referredCouponId,
          referrerRewardType: type,
          ...(type === "coupon"
            ? { referrerCouponId: couponId }
            : { referrerPoints: Number(points) }),
        } satisfies UpdateReferralSettingDto),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });

      enqueueSnackbar(tReports("referrals.setting.update.success"), {
        variant: "success",
      });

      closeDialog();

      router.refresh();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  });

  return (
    <FormBox id={REFERRAL_SETTING_FORM_ID} onSubmit={onSubmit}>
      <FormControl>
        <FormControlLabel
          control={
            <Switch
              checked={values.isEnabled}
              onChange={(_, checked) => setValue("isEnabled", checked)}
            />
          }
          label={tReports("referrals.setting.isEnabled.label")}
        />
        <FormHelperText>
          {tReports("referrals.setting.isEnabled.hint")}
        </FormHelperText>
      </FormControl>
      <TextField
        disabled={isLoading}
        error={!!errors.referredCouponId}
        fullWidth
        helperText={
          errors.referredCouponId?.message ??
          tReports("referrals.setting.referredCoupon.hint")
        }
        label={tReports("referrals.setting.referredCoupon.label")}
        onChange={({ target }) =>
          setValue("referredCouponId", target.value, {
            shouldValidate: isSubmitted,
          })
        }
        required
        select
        value={
          referredOptions.some(({ id }) => id === values.referredCouponId)
            ? values.referredCouponId
            : ""
        }
      >
        {referredOptions.map(({ code, id }) => (
          <MenuItem key={id} value={id}>
            {code}
          </MenuItem>
        ))}
      </TextField>
      <PrizeFields
        coupons={optionsOf(referrerCoupon, isRewardCoupon)}
        errors={errors.reward}
        loading={isLoading}
        onChange={(prize) =>
          setValue(
            "reward",
            { ...values.reward, ...prize },
            { shouldValidate: isSubmitted },
          )
        }
        prize={values.reward}
        typeLabel={tReports("referrals.setting.referrerReward")}
      />
      <NumberField
        error={!!errors.monthlyRewardLimit}
        fullWidth
        helperText={
          errors.monthlyRewardLimit?.message ??
          tReports("referrals.setting.monthlyRewardLimit.hint")
        }
        label={tReports("referrals.setting.monthlyRewardLimit.label")}
        max={MONTHLY_REWARD_LIMIT_MAX}
        min={1}
        onValueChange={(value) =>
          setValue("monthlyRewardLimit", value, { shouldValidate: isSubmitted })
        }
        required
        value={values.monthlyRewardLimit}
      />
    </FormBox>
  );
};

export default ReferralSettingDialog;
