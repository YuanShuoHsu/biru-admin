"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type EmailCampaignForm,
  MAX_LENGTHS,
  useEmailCampaignFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";

import { zodResolver } from "@hookform/resolvers/zod";

import { routing } from "@/i18n/routing";

import { apiClient } from "@/lib/api-client";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { EmailCampaign } from "@/types/emailCampaigns";

import { getErrorMessage } from "@/utils/errors";
import { localize, toLocalizedFormValue } from "@/utils/locale";

const LOCALIZED_FIELDS = ["subject", "body", "actionLabel"] as const;

export const EMAIL_CAMPAIGN_FORM_ID = "email-campaign-form";

interface EmailCampaignDialogProps {
  campaign: EmailCampaign | null;
  mutate: () => void;
}

const EmailCampaignDialog = ({
  campaign,
  mutate,
}: EmailCampaignDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tEmailCampaigns = useTranslations("emailCampaigns");

  const emailCampaignFormSchema = useEmailCampaignFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<EmailCampaignForm>({
    defaultValues: {
      actionLabel: toLocalizedFormValue(campaign?.actionLabel),
      actionPath: campaign?.actionPath ?? "",
      body: toLocalizedFormValue(campaign?.body),
      subject: toLocalizedFormValue(campaign?.subject),
    },
    resolver: zodResolver(emailCampaignFormSchema),
  });

  const [actionLabel, body, subject] = useWatch({
    control,
    name: ["actionLabel", "body", "subject"],
  });
  const texts = { actionLabel, body, subject };

  const onSubmitHandler = async (values: EmailCampaignForm) => {
    try {
      setDialog({ confirmLoading: true });

      const payload = {
        ...values,
        actionLabel: values.actionPath ? values.actionLabel : null,
        actionPath: values.actionPath || null,
      };

      if (campaign)
        await apiClient.PUT("/api/email-campaigns/{emailCampaignId}", {
          body: payload,
          params: { path: { emailCampaignId: campaign.id } },
        });
      else await apiClient.POST("/api/email-campaigns", { body: payload });

      enqueueSnackbar(
        tEmailCampaigns(`actions.${campaign ? "update" : "create"}.success`, {
          name: localize(values.subject, locale),
        }),
        { variant: "success" },
      );

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={EMAIL_CAMPAIGN_FORM_ID} onSubmit={onSubmit}>
      <LocalizedTextFields
        fields={(lang) =>
          LOCALIZED_FIELDS.map((field) => ({
            error: !!errors[field]?.[lang],
            fullWidth: true,
            helperText:
              errors[field]?.[lang]?.message ||
              tEmailCampaigns(`${field}.hint`),
            label:
              field === "actionLabel"
                ? `${tEmailCampaigns("actionLabel.label")} ${tCommon("optional")}`
                : tEmailCampaigns(`${field}.label`),
            onChange: (event) =>
              setValue(
                field,
                { ...texts[field], [lang]: event.target.value },
                { shouldDirty: true, shouldValidate: isSubmitted },
              ),
            required: field !== "actionLabel" && lang === routing.defaultLocale,
            slotProps: { htmlInput: { maxLength: MAX_LENGTHS[field] } },
            value: texts[field][lang] ?? "",
            ...(field === "body" && { minRows: 6, multiline: true }),
          }))
        }
      />
      <TextField
        error={!!errors.actionPath}
        fullWidth
        helperText={
          errors.actionPath?.message || tEmailCampaigns("actionPath.hint")
        }
        label={`${tEmailCampaigns("actionPath.label")} ${tCommon("optional")}`}
        placeholder="/order/pickup/biru"
        slotProps={{ htmlInput: { maxLength: MAX_LENGTHS.actionPath } }}
        {...register("actionPath")}
      />
    </FormBox>
  );
};

export default EmailCampaignDialog;
