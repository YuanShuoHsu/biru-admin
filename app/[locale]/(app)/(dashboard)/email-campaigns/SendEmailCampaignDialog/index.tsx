"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type SendEmailCampaignForm,
  useSendEmailCampaignFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { Alert, DialogContentText, TextField } from "@mui/material";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  EmailCampaign,
  EmailCampaignAudience,
} from "@/types/emailCampaigns";

import { getErrorMessage } from "@/utils/errors";
import { localize } from "@/utils/locale";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const SEND_EMAIL_CAMPAIGN_FORM_ID = "send-email-campaign-form";

interface SendEmailCampaignDialogProps {
  audience: EmailCampaignAudience;
  campaign: EmailCampaign;
  mutate: () => void;
}

const SendEmailCampaignDialog = ({
  audience: { dailyLimit, estimatedDays, recipients },
  campaign: { id, subject },
  mutate,
}: SendEmailCampaignDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tEmailCampaigns = useTranslations("emailCampaigns");

  const sendEmailCampaignFormSchema =
    useSendEmailCampaignFormSchema(recipients);

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<SendEmailCampaignForm>({
    defaultValues: { confirmation: "", scheduledAt: "" },
    resolver: zodResolver(sendEmailCampaignFormSchema),
  });

  const scheduledAt = useWatch({ control, name: "scheduledAt" });
  const scheduledAtDate = useMemo(
    () => (scheduledAt ? dayjs(scheduledAt) : null),
    [scheduledAt],
  );

  const name = localize(subject, locale);

  const onSubmitHandler = async (values: SendEmailCampaignForm) => {
    try {
      setDialog({ confirmLoading: true });

      await apiClient.POST("/api/email-campaigns/{emailCampaignId}/send", {
        body: values.scheduledAt ? { scheduledAt: values.scheduledAt } : {},
        params: { path: { emailCampaignId: id } },
      });

      enqueueSnackbar(
        tEmailCampaigns(
          `actions.send.${values.scheduledAt ? "scheduled" : "success"}`,
          { name },
        ),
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
    <FormBox id={SEND_EMAIL_CAMPAIGN_FORM_ID} onSubmit={onSubmit}>
      <DialogContentText>
        {tEmailCampaigns.rich("actions.send.confirm", {
          bold: (chunks) => <strong>{chunks}</strong>,
          name,
          recipients,
        })}
      </DialogContentText>
      <Alert severity={estimatedDays === null ? "error" : "info"}>
        {estimatedDays === null
          ? tEmailCampaigns("actions.send.paused")
          : tEmailCampaigns("actions.send.estimate", {
              dailyLimit,
              days: estimatedDays,
            })}
      </Alert>
      <DateTimePicker
        disablePast
        label={`${tEmailCampaigns("scheduledAt")} ${tCommon("optional")}`}
        onChange={(date) =>
          setValue(
            "scheduledAt",
            !date
              ? ""
              : date.isValid()
                ? date.startOf("minute").toISOString()
                : "Invalid Date",
            { shouldValidate: isSubmitted },
          )
        }
        slotProps={{
          field: { clearable: true },
          textField: {
            error: !!errors.scheduledAt,
            fullWidth: true,
            helperText:
              errors.scheduledAt?.message ||
              tEmailCampaigns("actions.send.scheduleHint"),
          },
        }}
        timezone={PLATFORM_TIMEZONE}
        value={scheduledAtDate}
      />
      <TextField
        autoComplete="off"
        error={!!errors.confirmation}
        fullWidth
        helperText={errors.confirmation?.message}
        label={tEmailCampaigns("actions.send.typeCount", {
          count: recipients,
        })}
        slotProps={{ htmlInput: { inputMode: "numeric" } }}
        {...register("confirmation")}
      />
    </FormBox>
  );
};

export default SendEmailCampaignDialog;
