"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { driveThruFormSchema, type UpdateDriveThruForm } from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  DialogContentText,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Switch,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  OrganizationResponse,
  UpdateOrganizationDriveThruDto,
} from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const UPDATE_DRIVE_THRU_FORM_ID = "update-drive-thru-form";

interface UpdateDriveThruDialogProps {
  onUpdated: (organization: OrganizationResponse) => void;
  organization: OrganizationResponse;
}

const UpdateDriveThruDialog = ({
  onUpdated,
  organization: { driveThruEnabled: initialDriveThruEnabled, name, slug },
}: UpdateDriveThruDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const { control, handleSubmit, setValue } = useForm<UpdateDriveThruForm>({
    defaultValues: { driveThruEnabled: initialDriveThruEnabled },
    resolver: zodResolver(driveThruFormSchema),
  });

  const driveThruEnabled = useWatch({ control, name: "driveThruEnabled" });

  const onSubmitHandler = async (values: UpdateDriveThruForm) => {
    try {
      setDialog({ confirmLoading: true });

      const updated = await fetcher<OrganizationResponse>(
        `/api/organizations/${slug}/drive-thru`,
        {
          body: JSON.stringify(values satisfies UpdateOrganizationDriveThruDto),
          headers: { "Content-Type": "application/json" },
          method: "PATCH",
        },
      );

      enqueueSnackbar(tOrganizations("inStore.driveThru.success", { name }), {
        variant: "success",
      });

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
    <FormBox id={UPDATE_DRIVE_THRU_FORM_ID} onSubmit={onSubmit}>
      <DialogContentText>{name}</DialogContentText>
      <FormControl fullWidth>
        <FormControlLabel
          control={
            <Switch
              checked={driveThruEnabled}
              onChange={(_event, checked) =>
                setValue("driveThruEnabled", checked)
              }
            />
          }
          label={tOrganizations("inStore.driveThru.enabled.label")}
        />
        <FormHelperText>
          {tOrganizations("inStore.driveThru.enabled.helperText")}
        </FormHelperText>
      </FormControl>
    </FormBox>
  );
};

export default UpdateDriveThruDialog;
