"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { type DefaultValues, useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";

import {
  COMMISSION_VALUE_MAX,
  type PartnerCommissionPlanForm,
  usePartnerCommissionPlanFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { BRAND_CURRENCY } from "@/constants/currency";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { InputAdornment, MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { partnerCommissionTypeValues } from "@/types/api";
import type { PartnerCommissionPlan } from "@/types/partners";

import { getErrorMessage } from "@/utils/errors";

export const PARTNER_COMMISSION_PLAN_FORM_ID = "partner-commission-plan-form";

interface PartnerCommissionPlanDialogProps {
  mutate: () => void;
  plan: PartnerCommissionPlan | null;
}

const PartnerCommissionPlanDialog = ({
  mutate,
  plan,
}: PartnerCommissionPlanDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tPartners = useTranslations("partners");

  const planFormSchema = usePartnerCommissionPlanFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<PartnerCommissionPlanForm>({
    defaultValues: {
      commissionType: plan?.commissionType ?? "percentage",
      commissionValue: plan ? Number(plan.commissionValue) : undefined,
      name: plan?.name ?? "",
      newCustomerCommissionValue:
        plan?.newCustomerCommissionValue != null
          ? Number(plan.newCustomerCommissionValue)
          : undefined,
    } satisfies DefaultValues<PartnerCommissionPlanForm>,
    resolver: zodResolver(planFormSchema),
  });

  const [commissionType, commissionValue, newCustomerCommissionValue] =
    useWatch({
      control,
      name: ["commissionType", "commissionValue", "newCustomerCommissionValue"],
    });

  const valueFields = [
    {
      field: "commissionValue",
      label: tPartners("plans.commissionValue.label"),
      required: true,
      value: commissionValue,
    },
    {
      field: "newCustomerCommissionValue",
      label: `${tPartners("plans.newCustomerCommissionValue.label")} ${tCommon("optional")}`,
      required: false,
      value: newCustomerCommissionValue,
    },
  ] as const;

  const onSubmitHandler = async (values: PartnerCommissionPlanForm) => {
    try {
      setDialog({ confirmLoading: true });

      // 計算方式和兩個數字要整組送出，只送其中一欄會和別人剛存的值混成沒人設定過的分潤
      const commission = {
        commissionType: values.commissionType,
        commissionValue: values.commissionValue,
        newCustomerCommissionValue: values.newCustomerCommissionValue ?? null,
      };

      if (plan) {
        const changes = {
          ...((dirtyFields.commissionType ||
            dirtyFields.commissionValue ||
            dirtyFields.newCustomerCommissionValue) &&
            commission),
          ...(dirtyFields.name && { name: values.name }),
        };

        if (!Object.keys(changes).length) {
          closeDialog();

          return;
        }

        await apiClient.PATCH(
          "/api/partner-commission-plans/{partnerCommissionPlanId}",
          {
            body: changes,
            params: { path: { partnerCommissionPlanId: plan.id } },
          },
        );
      } else
        await apiClient.POST("/api/partner-commission-plans", {
          body: { ...commission, name: values.name },
        });

      enqueueSnackbar(
        tPartners(`plans.actions.${plan ? "update" : "create"}.success`, {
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
    <FormBox id={PARTNER_COMMISSION_PLAN_FORM_ID} onSubmit={onSubmit}>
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
        fullWidth
        label={tPartners("plans.commissionType.label")}
        onChange={(event) =>
          setValue(
            "commissionType",
            event.target.value as PartnerCommissionPlanForm["commissionType"],
            { shouldDirty: true, shouldValidate: isSubmitted },
          )
        }
        required
        select
        value={commissionType}
      >
        {partnerCommissionTypeValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tPartners(`plans.commissionType.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      {valueFields.map(({ field, label, required, value }) => (
        <NumericFormat
          allowNegative={false}
          customInput={TextField}
          decimalScale={commissionType === "percentage" ? 2 : 0}
          error={!!errors[field]}
          fullWidth
          helperText={
            errors[field]?.message || tPartners(`plans.${field}.hint`)
          }
          isAllowed={({ floatValue }) =>
            floatValue === undefined || floatValue <= COMMISSION_VALUE_MAX
          }
          key={field}
          label={label}
          onValueChange={({ floatValue }) => {
            if (floatValue !== value)
              setValue(field, floatValue as number, {
                shouldDirty: true,
                shouldValidate: isSubmitted,
              });
          }}
          required={required}
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  {commissionType === "percentage"
                    ? "%"
                    : (plan?.currency ?? BRAND_CURRENCY)}
                </InputAdornment>
              ),
            },
          }}
          thousandSeparator=","
          value={value ?? ""}
        />
      ))}
    </FormBox>
  );
};

export default PartnerCommissionPlanDialog;
