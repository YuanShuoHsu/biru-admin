"use client";

import { useTranslations } from "next-intl";

import UpdatePointSettingDialog from "./UpdatePointSettingDialog";

import DetailsCard from "@/components/DetailsCard";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { PointSetting } from "@/types/points";

interface PointSettingsProps {
  pointSetting: PointSetting;
}

const PointSettings = ({ pointSetting }: PointSettingsProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tPointSettings = useTranslations("pointSettings");

  const handleUpdate = () =>
    setDialog({
      content: <UpdatePointSettingDialog pointSetting={pointSetting} />,
      formId: "update-point-setting-form",
      open: true,
      title: tPointSettings("update.title"),
    });

  const { accountingValuePerPoint, amountPerPoint } = pointSetting;

  const items = [
    {
      key: "amountPerPoint",
      label: tPointSettings("amountPerPoint.label"),
      value: tPointSettings("amountPerPoint.value", { value: amountPerPoint }),
    },
    {
      key: "accountingValuePerPoint",
      label: tPointSettings("accountingValuePerPoint.label"),
      value:
        accountingValuePerPoint != null
          ? tPointSettings("accountingValuePerPoint.value", {
              value: Number(accountingValuePerPoint),
            })
          : tPointSettings("accountingValuePerPoint.empty"),
    },
  ];

  return (
    <DetailsCard
      action={{ label: tPointSettings("update.title"), onClick: handleUpdate }}
      items={items}
    />
  );
};

export default PointSettings;
