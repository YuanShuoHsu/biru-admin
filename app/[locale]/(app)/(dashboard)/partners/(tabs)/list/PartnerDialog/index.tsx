"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import { type PartnerForm, usePartnerFormSchema } from "./definitions";

import ErrorAlert from "@/components/ErrorAlert";
import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { useFormatCommission } from "@/hooks/useFormatCommission";

import { apiClient } from "@/lib/api-client";

import {
  FormControl,
  FormControlLabel,
  FormHelperText,
  MenuItem,
  Switch,
  TextField,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { partnerPayeeTypeValues } from "@/types/api";
import type { Partner, PartnerCommissionPlan } from "@/types/partners";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const PARTNER_FORM_ID = "partner-form";

interface PartnerDialogProps {
  mutate: () => void;
  partner: Partner | null;
}

const PartnerDialog = ({ mutate, partner }: PartnerDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const formatCommission = useFormatCommission();

  const tPartners = useTranslations("partners");

  const {
    data: plans,
    error: plansError,
    mutate: mutatePlans,
  } = useSWR<PartnerCommissionPlan[]>("/api/partner-commission-plans", fetcher);
  const planOptions = plans ?? (partner ? [partner.commissionPlan] : []);

  const partnerFormSchema = usePartnerFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<PartnerForm>({
    defaultValues: {
      commissionPlanId: partner?.commissionPlan.id ?? "",
      contact: partner?.contact ?? "",
      isHealthSupplementExempt: partner?.isHealthSupplementExempt ?? false,
      name: partner?.name ?? "",
      note: partner?.note ?? "",
      payeeType: partner?.payeeType ?? "residentIndividual",
    },
    resolver: zodResolver(partnerFormSchema),
  });

  const [commissionPlanId, isHealthSupplementExempt, payeeType] = useWatch({
    control,
    name: ["commissionPlanId", "isHealthSupplementExempt", "payeeType"],
  });

  const onSubmitHandler = async (values: PartnerForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        commissionPlanId: values.commissionPlanId,
        contact: values.contact || null,
        isHealthSupplementExempt: values.isHealthSupplementExempt,
        name: values.name,
        note: values.note || null,
        payeeType: values.payeeType,
      };

      if (partner) {
        const changes = {
          ...(dirtyFields.commissionPlanId && {
            commissionPlanId: body.commissionPlanId,
          }),
          ...(dirtyFields.contact && { contact: body.contact }),
          ...(dirtyFields.isHealthSupplementExempt && {
            isHealthSupplementExempt: body.isHealthSupplementExempt,
          }),
          ...(dirtyFields.name && { name: body.name }),
          ...(dirtyFields.note && { note: body.note }),
          ...(dirtyFields.payeeType && { payeeType: body.payeeType }),
        };

        if (!Object.keys(changes).length) {
          closeDialog();

          return;
        }

        await apiClient.PATCH("/api/partners/{partnerId}", {
          body: changes,
          params: { path: { partnerId: partner.id } },
        });
      } else await apiClient.POST("/api/partners", { body });

      enqueueSnackbar(
        tPartners(`list.actions.${partner ? "update" : "create"}.success`, {
          name: values.name,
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
    <FormBox id={PARTNER_FORM_ID} onSubmit={onSubmit}>
      {plansError && <ErrorAlert onRetry={() => mutatePlans()} />}
      <TextField
        error={!!errors.name}
        fullWidth
        helperText={errors.name?.message}
        label={tPartners("name.label")}
        placeholder={tPartners("name.placeholder")}
        required
        {...register("name")}
      />
      <TextField
        error={!!errors.commissionPlanId}
        fullWidth
        helperText={
          errors.commissionPlanId?.message ||
          tPartners(
            `list.commissionPlan.${plans?.length === 0 ? "empty" : "hint"}`,
          )
        }
        label={tPartners("list.commissionPlan.label")}
        onChange={(event) =>
          setValue("commissionPlanId", event.target.value, {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          })
        }
        required
        select
        value={commissionPlanId}
      >
        {planOptions.map(({ commissionType, commissionValue, id, name }) => (
          <MenuItem key={id} value={id}>
            {`${name} (${formatCommission(commissionType, commissionValue)})`}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        fullWidth
        helperText={tPartners("list.payeeType.hint")}
        label={tPartners("list.payeeType.label")}
        onChange={(event) =>
          setValue(
            "payeeType",
            event.target.value as PartnerForm["payeeType"],
            { shouldDirty: true },
          )
        }
        select
        value={payeeType}
      >
        {partnerPayeeTypeValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tPartners(`list.payeeType.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      {payeeType !== "company" && (
        <FormControl fullWidth>
          <FormControlLabel
            control={
              <Switch
                checked={isHealthSupplementExempt}
                onChange={(_event, checked) =>
                  setValue("isHealthSupplementExempt", checked, {
                    shouldDirty: true,
                  })
                }
              />
            }
            label={tPartners("list.isHealthSupplementExempt.label")}
          />
          <FormHelperText>
            {tPartners("list.isHealthSupplementExempt.hint")}
          </FormHelperText>
        </FormControl>
      )}
      <TextField
        error={!!errors.contact}
        fullWidth
        helperText={errors.contact?.message}
        label={tPartners("list.contact.label")}
        placeholder={tPartners("list.contact.placeholder")}
        {...register("contact")}
      />
      <TextField
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={tPartners("list.note.label")}
        minRows={3}
        multiline
        placeholder={tPartners("list.note.placeholder")}
        {...register("note")}
      />
    </FormBox>
  );
};

export default PartnerDialog;
