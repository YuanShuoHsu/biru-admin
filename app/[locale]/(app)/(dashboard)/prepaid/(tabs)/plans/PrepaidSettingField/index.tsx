"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { apiClient } from "@/lib/api-client";

import { Alert, MenuItem, Stack, TextField } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";
import type { PrepaidSetting } from "@/types/prepaid";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getOrganizationLabel } from "@/utils/organizations";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(1),
}));

const StyledTextField = styled(TextField)({
  maxWidth: 400,
});

interface PrepaidSettingFieldProps {
  organizations: OrganizationResponse[];
  setting: PrepaidSetting;
}

const PrepaidSettingField = ({
  organizations,
  setting,
}: PrepaidSettingFieldProps) => {
  const [isSaving, setIsSaving] = useState(false);

  const tCommon = useTranslations("common");
  const tPrepaid = useTranslations("prepaid");

  const { data: { canSell, invoiceOrganizationId } = setting, mutate } =
    useSWR<PrepaidSetting>("/api/prepaid-settings", fetcher, {
      fallbackData: setting,
    });

  const handleChange = async ({
    target: { value },
  }: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setIsSaving(true);

    try {
      const { data } = await apiClient.PATCH("/api/prepaid-settings", {
        body: { invoiceOrganizationId: value || null },
      });
      await mutate(data, { revalidate: false });

      enqueueSnackbar(tPrepaid("settings.success"), { variant: "success" });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <StyledStack>
      <StyledTextField
        disabled={isSaving}
        fullWidth
        helperText={tPrepaid("settings.invoiceOrganization.hint")}
        label={tPrepaid("settings.invoiceOrganization.label")}
        onChange={handleChange}
        select
        size="small"
        value={invoiceOrganizationId ?? ""}
      >
        <MenuItem value="">
          {tPrepaid("settings.invoiceOrganization.none")}
        </MenuItem>
        {organizations.map((organization) => (
          <MenuItem key={organization.id} value={organization.id}>
            {getOrganizationLabel(tCommon, organization)}
          </MenuItem>
        ))}
      </StyledTextField>
      {!canSell && (
        <Alert severity="warning">
          {tPrepaid(
            invoiceOrganizationId
              ? "settings.cannotSell"
              : "settings.notConfigured",
          )}
        </Alert>
      )}
    </StyledStack>
  );
};

export default PrepaidSettingField;
