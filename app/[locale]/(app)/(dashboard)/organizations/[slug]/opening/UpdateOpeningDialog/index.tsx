"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type OpeningForm, useOpeningFormSchema } from "./definitions";

import { toStoreDate } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  FormControl,
  FormControlLabel,
  FormHelperText,
  Switch,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  OrganizationResponse,
  UpdateOrganizationOpeningDto,
} from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const UPDATE_OPENING_FORM_ID = "update-opening-form";

interface UpdateOpeningDialogProps {
  onUpdated: (organization: OrganizationResponse) => void;
  organization: OrganizationResponse;
}

const UpdateOpeningDialog = ({
  onUpdated,
  organization: { comingSoon: initialComingSoon, name, openingDate, slug },
}: UpdateOpeningDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const openingFormSchema = useOpeningFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<OpeningForm>({
    defaultValues: {
      comingSoon: initialComingSoon,
      openingDate: (initialComingSoon && openingDate) || "",
    },
    resolver: zodResolver(openingFormSchema),
  });

  const [comingSoon, date] = useWatch({
    control,
    name: ["comingSoon", "openingDate"],
  });
  const dateValue = useMemo(() => (date ? toStoreDate(date) : null), [date]);

  const onSubmitHandler = async (values: OpeningForm) => {
    try {
      setDialog({ confirmLoading: true });

      const updated = await fetcher<OrganizationResponse>(
        `/api/organizations/${slug}/opening`,
        {
          body: JSON.stringify({
            comingSoon: values.comingSoon,
            openingDate: (values.comingSoon && values.openingDate) || null,
          } satisfies UpdateOrganizationOpeningDto),
          headers: { "Content-Type": "application/json" },
          method: "PATCH",
        },
      );

      enqueueSnackbar(
        tOrganizations("opening.actions.updateOpening.success", { name }),
        { variant: "success" },
      );

      onUpdated(updated);

      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={UPDATE_OPENING_FORM_ID} onSubmit={onSubmit}>
      <FormControl>
        <FormControlLabel
          control={
            <Switch
              checked={comingSoon}
              onChange={(_event, checked) => setValue("comingSoon", checked)}
            />
          }
          label={tOrganizations("opening.comingSoon.label")}
        />
        <FormHelperText>
          {tOrganizations("opening.comingSoon.hint")}
        </FormHelperText>
      </FormControl>
      {comingSoon && (
        <DatePicker
          disablePast
          label={`${tOrganizations("opening.openingDate.label")} ${tCommon("optional")}`}
          onChange={(value) =>
            setValue(
              "openingDate",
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
              error: !!errors.openingDate,
              fullWidth: true,
              helperText:
                errors.openingDate?.message ||
                tOrganizations("opening.openingDate.hint"),
            },
          }}
          timezone={STORE_TIMEZONE}
          value={dateValue}
        />
      )}
    </FormBox>
  );
};

export default UpdateOpeningDialog;
