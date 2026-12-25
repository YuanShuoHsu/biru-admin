"use client";

import { useTranslations } from "next-intl";

import CustomerRewardDialog, {
  CUSTOMER_REWARD_FORM_ID,
} from "./CustomerRewardDialog";

import DetailsCard from "@/components/DetailsCard";

import { Alert, Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { leaderboardBoardValues } from "@/types/api";
import type { CustomerRewardSetting } from "@/types/reports";

type Reward =
  | CustomerRewardSetting["leaderboardRewards"][number]
  | CustomerRewardSetting["milestoneRewards"][number];

interface CustomerRewardsProps {
  canWrite: boolean;
  organizationSlug?: string;
  setting: CustomerRewardSetting;
}

const CustomerRewards = ({
  canWrite,
  organizationSlug,
  setting,
}: CustomerRewardsProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tReports = useTranslations("reports");

  const { leaderboardRewards, milestoneNoticeRemaining, milestoneRewards } =
    setting;

  const title = tReports(
    `customers.scope.${organizationSlug ? "store" : "brand"}`,
  );

  const handleUpdate = () =>
    setDialog({
      content: (
        <CustomerRewardDialog
          organizationSlug={organizationSlug}
          setting={setting}
        />
      ),
      formId: CUSTOMER_REWARD_FORM_ID,
      open: true,
      title: `${tReports("customerRewards.update.title")}${tCommon("parenthesisOpen")}${title}${tCommon("parenthesisClose")}`,
    });

  const renderRewards = (rewards: Reward[]) =>
    rewards.length
      ? rewards.map((reward) => (
          <Typography key={reward.id} variant="body1">
            {"board" in reward
              ? tReports("customerRewards.maxRank.value", {
                  maxRank: reward.maxRank,
                })
              : tReports("customerRewards.serial.value", {
                  serial: reward.serial,
                })}
            {tCommon("colon")}
            {reward.couponCode ??
              tReports("customerRewards.points.value", {
                points: reward.points ?? 0,
              })}
          </Typography>
        ))
      : tReports("customerRewards.empty");

  const unavailableCodes = new Set(
    [...leaderboardRewards, ...milestoneRewards].flatMap(
      ({ couponCode, issuable }) => (couponCode && !issuable ? couponCode : []),
    ),
  );

  return (
    <>
      <Typography component="h2" variant="h6">
        {title}
      </Typography>
      {unavailableCodes.size > 0 && (
        <Alert severity="warning">
          {tReports("customerRewards.unavailable", {
            codes: [...unavailableCodes].join(tCommon("delimiter")),
          })}
        </Alert>
      )}
      <DetailsCard
        action={
          canWrite
            ? {
                label: tReports("customerRewards.update.title"),
                onClick: handleUpdate,
              }
            : undefined
        }
        items={[
          ...leaderboardBoardValues.map((board) => ({
            key: board,
            label: tReports(`customerRewards.board.${board}`),
            value: renderRewards(
              leaderboardRewards.filter((reward) => reward.board === board),
            ),
          })),
          {
            key: "milestoneRewards",
            label: tReports("customerRewards.milestoneRewards"),
            value: renderRewards(milestoneRewards),
          },
          {
            key: "milestoneNoticeRemaining",
            label: tReports("customerRewards.noticeRemaining.label"),
            value: tReports("customerRewards.noticeRemaining.value", {
              count: milestoneNoticeRemaining,
            }),
          },
        ]}
      />
    </>
  );
};

export default CustomerRewards;
