"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import {
  type CustomerRewardForm,
  NOTICE_REMAINING_MAX,
  RANK_MAX,
  useCustomerRewardFormSchema,
} from "./definitions";
import RewardRow, { type PrizeValues } from "./RewardRow";

import FormBox from "@/components/FormBox";
import NumberField from "@/components/NumberField";

import { MAX_PAGE_SIZE } from "@/constants/pagination";

import { zodResolver } from "@hookform/resolvers/zod";

import { useRouter } from "@/i18n/navigation";

import { Add } from "@mui/icons-material";
import {
  Button,
  FormHelperText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import {
  milestoneRewardInputDtoSerialValues,
  rewardBoardValues,
} from "@/types/api";
import type { CouponListResponse } from "@/types/coupons";
import type {
  CustomerRewardSetting,
  UpdateCustomerRewardSettingDto,
} from "@/types/reports";

import { getCouponsPath } from "@/utils/coupons";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const CUSTOMER_REWARD_FORM_ID = "customer-reward-form";

const HeadingStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
  justifyContent: "space-between",
}));

const EMPTY_PRIZE: PrizeValues = { couponId: "", points: null, type: "points" };

const toPrizeValues = ({
  couponId,
  points,
  type,
}:
  | CustomerRewardSetting["milestoneRewards"][number]
  | CustomerRewardSetting["leaderboardRewards"][number]): PrizeValues => ({
  couponId: couponId ?? "",
  points,
  type,
});

const toPrizeInput = ({ couponId, points, type }: PrizeValues) =>
  type === "coupon" ? { couponId, type } : { points: Number(points), type };

const fetchCoupons = async (path: string) => {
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

interface CustomerRewardDialogProps {
  organizationSlug?: string;
  setting: CustomerRewardSetting;
}

const CustomerRewardDialog = ({
  organizationSlug,
  setting,
}: CustomerRewardDialogProps) => {
  const router = useRouter();

  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tReports = useTranslations("reports");

  const customerRewardFormSchema = useCustomerRewardFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<CustomerRewardForm>({
    defaultValues: {
      leaderboardRewards: setting.leaderboardRewards.map((reward) => ({
        ...toPrizeValues(reward),
        board: reward.board,
        maxRank: reward.maxRank,
      })),
      milestoneNoticeRemaining: setting.milestoneNoticeRemaining,
      milestoneRewards: setting.milestoneRewards.map((reward) => ({
        ...toPrizeValues(reward),
        serial:
          reward.serial as CustomerRewardForm["milestoneRewards"][number]["serial"],
      })),
    },
    resolver: zodResolver(customerRewardFormSchema),
  });

  const leaderboard = useFieldArray({ control, name: "leaderboardRewards" });
  const milestone = useFieldArray({ control, name: "milestoneRewards" });

  const [leaderboardRewards, milestoneNoticeRemaining, milestoneRewards] =
    useWatch({
      control,
      name: [
        "leaderboardRewards",
        "milestoneNoticeRemaining",
        "milestoneRewards",
      ],
    });

  const { data: coupons = [], isLoading } = useSWR(
    getCouponsPath(organizationSlug),
    fetchCoupons,
  );
  const savedCoupons = new Map(
    [...setting.leaderboardRewards, ...setting.milestoneRewards].flatMap(
      ({ couponCode, couponId }) =>
        couponId && couponCode ? [[couponId, couponCode] as const] : [],
    ),
  );
  // 已經設定的券停用或過期後，仍要顯示原本選的是哪一張
  const couponOptions = [
    ...new Map([
      ...savedCoupons,
      ...coupons.flatMap(({ code, grantable, id, newCustomerOnly }) =>
        grantable && !newCustomerOnly ? [[id, code] as const] : [],
      ),
    ]),
  ].map(([id, code]) => ({ code, id }));

  const onSubmitHandler = async (values: CustomerRewardForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher<CustomerRewardSetting>(
        organizationSlug
          ? `/api/organizations/${organizationSlug}/customer-rewards`
          : "/api/customer-rewards",
        {
          body: JSON.stringify({
            leaderboardRewards: values.leaderboardRewards.map((reward) => ({
              ...toPrizeInput(reward),
              board: reward.board,
              maxRank: Number(reward.maxRank),
            })),
            milestoneNoticeRemaining: Number(values.milestoneNoticeRemaining),
            milestoneRewards: values.milestoneRewards.map((reward) => ({
              ...toPrizeInput(reward),
              serial: reward.serial,
            })),
          } satisfies UpdateCustomerRewardSettingDto),
          headers: { "Content-Type": "application/json" },
          method: "PUT",
        },
      );

      enqueueSnackbar(tReports("customerRewards.update.success"), {
        variant: "success",
      });

      closeDialog();

      router.refresh();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  const nextSerial = milestoneRewardInputDtoSerialValues.find(
    (serial) => !milestoneRewards.some((reward) => reward.serial === serial),
  );

  return (
    <FormBox id={CUSTOMER_REWARD_FORM_ID} onSubmit={onSubmit}>
      <Typography color="textSecondary" variant="body2">
        {tReports("customerRewards.hint")}
      </Typography>
      <HeadingStack direction="row">
        <Typography variant="subtitle2">
          {tReports("customerRewards.leaderboardRewards")}
        </Typography>
        <Button
          onClick={() =>
            leaderboard.append({
              ...EMPTY_PRIZE,
              board: "spending",
              maxRank: null,
            })
          }
          size="small"
          startIcon={<Add />}
        >
          {tReports("customerRewards.addLeaderboard")}
        </Button>
      </HeadingStack>
      <FormHelperText>{tReports("customerRewards.tierHint")}</FormHelperText>
      {leaderboard.fields.map(({ id }, index) => {
        const reward = leaderboardRewards[index];
        const rowErrors = errors.leaderboardRewards?.[index];

        return (
          reward && (
            <RewardRow
              coupons={couponOptions}
              errors={rowErrors}
              key={id}
              loading={isLoading}
              onChange={(prize) =>
                setValue(
                  `leaderboardRewards.${index}`,
                  { ...reward, ...prize },
                  { shouldValidate: isSubmitted },
                )
              }
              onRemove={() => leaderboard.remove(index)}
              prize={reward}
            >
              <TextField
                label={tReports("customerRewards.board.label")}
                onChange={({ target }) =>
                  setValue(
                    `leaderboardRewards.${index}.board`,
                    target.value as typeof reward.board,
                    { shouldValidate: isSubmitted },
                  )
                }
                select
                value={reward.board}
              >
                {rewardBoardValues.map((value) => (
                  <MenuItem key={value} value={value}>
                    {tReports(`customers.${value}`)}
                  </MenuItem>
                ))}
              </TextField>
              <NumberField
                error={!!rowErrors?.maxRank}
                helperText={rowErrors?.maxRank?.message}
                label={tReports("customerRewards.maxRank.label")}
                max={RANK_MAX}
                min={1}
                onValueChange={(value) =>
                  setValue(`leaderboardRewards.${index}.maxRank`, value, {
                    shouldValidate: isSubmitted,
                  })
                }
                required
                value={reward.maxRank}
              />
            </RewardRow>
          )
        );
      })}
      <HeadingStack direction="row">
        <Typography variant="subtitle2">
          {tReports("customerRewards.milestoneRewards")}
        </Typography>
        <Button
          disabled={!nextSerial}
          onClick={() =>
            nextSerial &&
            milestone.append({ ...EMPTY_PRIZE, serial: nextSerial })
          }
          size="small"
          startIcon={<Add />}
        >
          {tReports("customerRewards.addMilestone")}
        </Button>
      </HeadingStack>
      {milestone.fields.map(({ id }, index) => {
        const reward = milestoneRewards[index];
        const rowErrors = errors.milestoneRewards?.[index];

        return (
          reward && (
            <RewardRow
              coupons={couponOptions}
              errors={rowErrors}
              key={id}
              loading={isLoading}
              onChange={(prize) =>
                setValue(
                  `milestoneRewards.${index}`,
                  { ...reward, ...prize },
                  { shouldValidate: isSubmitted },
                )
              }
              onRemove={() => milestone.remove(index)}
              prize={reward}
            >
              <TextField
                error={!!rowErrors?.serial}
                helperText={rowErrors?.serial?.message}
                label={tReports("customerRewards.serial.label")}
                onChange={({ target }) =>
                  setValue(
                    `milestoneRewards.${index}.serial`,
                    Number(target.value) as typeof reward.serial,
                    { shouldValidate: isSubmitted },
                  )
                }
                select
                value={reward.serial}
              >
                {milestoneRewardInputDtoSerialValues.map((serial) => (
                  <MenuItem key={serial} value={serial}>
                    {tReports("customerRewards.serial.value", { serial })}
                  </MenuItem>
                ))}
              </TextField>
            </RewardRow>
          )
        );
      })}
      <NumberField
        error={!!errors.milestoneNoticeRemaining}
        fullWidth
        helperText={
          errors.milestoneNoticeRemaining?.message ??
          tReports("customerRewards.noticeRemaining.hint")
        }
        label={tReports("customerRewards.noticeRemaining.label")}
        max={NOTICE_REMAINING_MAX}
        min={0}
        onValueChange={(value) =>
          setValue("milestoneNoticeRemaining", value, {
            shouldValidate: isSubmitted,
          })
        }
        required
        value={milestoneNoticeRemaining}
      />
    </FormBox>
  );
};

export default CustomerRewardDialog;
