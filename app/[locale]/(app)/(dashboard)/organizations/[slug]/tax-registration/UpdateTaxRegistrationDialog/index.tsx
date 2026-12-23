"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  DATE_FIELDS,
  type TaxRegistrationForm,
  useTaxRegistrationFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { TaxRegistration } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const useStoreDate = (value: string) =>
  useMemo(() => (value ? dayjs.tz(value, STORE_TIMEZONE) : null), [value]);

interface UpdateTaxRegistrationDialogProps {
  onUpdated: (taxRegistration: TaxRegistration) => void;
  organizationSlug: string;
  taxRegistration: TaxRegistration;
}

const UpdateTaxRegistrationDialog = ({
  onUpdated,
  organizationSlug,
  taxRegistration,
}: UpdateTaxRegistrationDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const taxRegistrationFormSchema = useTaxRegistrationFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<TaxRegistrationForm>({
    defaultValues: {
      taxDeregisteredOn: taxRegistration.taxDeregisteredOn ?? "",
      taxId: taxRegistration.taxId ?? "",
      taxResumedOn: taxRegistration.taxResumedOn ?? "",
      taxSuspendedFrom: taxRegistration.taxSuspendedFrom ?? "",
    },
    resolver: zodResolver(taxRegistrationFormSchema),
  });

  const [taxDeregisteredOn, taxResumedOn, taxSuspendedFrom] = useWatch({
    control,
    name: ["taxDeregisteredOn", "taxResumedOn", "taxSuspendedFrom"],
  });
  const dates = {
    taxDeregisteredOn: useStoreDate(taxDeregisteredOn),
    taxResumedOn: useStoreDate(taxResumedOn),
    taxSuspendedFrom: useStoreDate(taxSuspendedFrom),
  };

  const onSubmitHandler = async (values: TaxRegistrationForm) => {
    try {
      setDialog({ confirmLoading: true });

      const updated = await fetcher<TaxRegistration>(
        `/api/organizations/${organizationSlug}/tax-registration`,
        {
          body: JSON.stringify({
            taxDeregisteredOn: values.taxDeregisteredOn || null,
            taxId: values.taxId || null,
            taxResumedOn: values.taxResumedOn || null,
            taxSuspendedFrom: values.taxSuspendedFrom || null,
          } satisfies TaxRegistration),
          headers: { "Content-Type": "application/json" },
          method: "PUT",
        },
      );

      enqueueSnackbar(tOrganizations("taxRegistration.success"), {
        variant: "success",
      });

      closeDialog();

      onUpdated(updated);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="update-tax-registration-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.taxId}
        fullWidth
        helperText={errors.taxId?.message}
        label={`${tOrganizations("taxRegistration.taxId.label")} ${tCommon("optional")}`}
        slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 8 } }}
        {...register("taxId")}
      />
      {DATE_FIELDS.map((field) => (
        <DatePicker
          key={field}
          label={`${tOrganizations(`taxRegistration.${field}.label`)} ${tCommon("optional")}`}
          onChange={(value) =>
            setValue(
              field,
              !value
                ? ""
                : value.isValid()
                  ? value.format("YYYY-MM-DD")
                  : "Invalid Date",
              { shouldValidate: isSubmitted },
            )
          }
          slotProps={{
            field: { clearable: true },
            textField: {
              error: !!errors[field],
              fullWidth: true,
              helperText: errors[field]?.message,
            },
          }}
          timezone={STORE_TIMEZONE}
          value={dates[field]}
        />
      ))}
    </FormBox>
  );
};

export default UpdateTaxRegistrationDialog;
