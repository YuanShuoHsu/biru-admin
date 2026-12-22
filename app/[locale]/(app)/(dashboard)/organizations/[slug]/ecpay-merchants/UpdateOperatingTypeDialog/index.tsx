"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type OperatingTypeForm, operatingTypeFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { organizationOperatingTypeValues } from "@/types/api";
import type {
  OperatingTypeResponse,
  OrganizationOperatingType,
  UpdateOperatingTypeDto,
} from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const UPDATE_OPERATING_TYPE_FORM_ID = "update-operating-type-form";

interface UpdateOperatingTypeDialogProps {
  onUpdated: (operatingType: OrganizationOperatingType) => void;
  operatingType: OrganizationOperatingType;
  organizationId: string;
}

const UpdateOperatingTypeDialog = ({
  onUpdated,
  operatingType: initialOperatingType,
  organizationId,
}: UpdateOperatingTypeDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const { control, handleSubmit, setValue } = useForm<OperatingTypeForm>({
    defaultValues: { operatingType: initialOperatingType },
    resolver: zodResolver(operatingTypeFormSchema),
  });

  const operatingType = useWatch({ control, name: "operatingType" });

  const onSubmitHandler = async (values: OperatingTypeForm) => {
    try {
      setDialog({ confirmLoading: true });

      const updated = await fetcher<OperatingTypeResponse>(
        `/api/organizations/${organizationId}/operating-type`,
        {
          body: JSON.stringify(values satisfies UpdateOperatingTypeDto),
          headers: { "Content-Type": "application/json" },
          method: "PUT",
        },
      );

      enqueueSnackbar(tOrganizations("operatingType.success"), {
        variant: "success",
      });

      closeDialog();

      onUpdated(updated.operatingType);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={UPDATE_OPERATING_TYPE_FORM_ID} onSubmit={onSubmit}>
      <TextField
        fullWidth
        label={tOrganizations("operatingType.label")}
        onChange={(event) =>
          setValue(
            "operatingType",
            event.target.value as OrganizationOperatingType,
          )
        }
        select
        value={operatingType}
      >
        {organizationOperatingTypeValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tOrganizations(`operatingType.options.${value}`)}
          </MenuItem>
        ))}
      </TextField>
    </FormBox>
  );
};

export default UpdateOperatingTypeDialog;
