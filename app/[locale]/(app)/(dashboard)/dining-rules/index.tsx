"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";

import UpdateDiningRulesDialog, {
  UPDATE_DINING_RULES_FORM_ID,
} from "./UpdateDiningRulesDialog";

import DiningRulesContent from "@/components/DiningRulesCard/DiningRulesContent";
import DetailsCard from "@/components/DetailsCard";

import { Alert, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { DiningRules as DiningRulesData } from "@/types/menus";

import { localize } from "@/utils/locale";

const NameTypography = styled(Typography)({
  fontWeight: "bold",
});

interface DiningRulesProps {
  diningRules: DiningRulesData;
}

const DiningRules = ({ diningRules }: DiningRulesProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();
  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const handleUpdate = () =>
    setDialog({
      content: <UpdateDiningRulesDialog diningRules={diningRules} />,
      formId: UPDATE_DINING_RULES_FORM_ID,
      open: true,
      title: tMenus("diningRules.brand.title"),
    });

  return (
    <>
      <Alert severity="info">
        {tMenus("diningRules.brand.intro")}
        {tMenus("diningRules.brand.ownNote")}
        <br />
        {tMenus("diningRules.brand.wifiNote")}
        <br />
        {tMenus("diningRules.brand.driveThruNote")}
        <br />
        {tMenus("diningRules.brand.reservationNote")}
      </Alert>
      <DetailsCard
        action={{
          label: tMenus("diningRules.brand.title"),
          onClick: handleUpdate,
        }}
      >
        <NameTypography variant="h6">
          {localize(diningRules.name, locale)}
        </NameTypography>
        <DiningRulesContent
          description={localize(diningRules.description, locale)}
        />
        <Typography color="textSecondary" variant="body2">
          {tMenus("diningRules.brand.updatedAt")}
          {tCommon("colon")}
          {format.dateTime(new Date(diningRules.updatedAt), "short")}
        </Typography>
      </DetailsCard>
    </>
  );
};

export default DiningRules;
