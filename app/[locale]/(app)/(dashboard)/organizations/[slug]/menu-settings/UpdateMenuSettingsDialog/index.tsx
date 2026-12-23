"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  MENU_SETTINGS,
  menuSettingsFormSchema,
  type UpdateMenuSettingsForm,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  FormControl,
  FormControlLabel,
  FormHelperText,
  Switch,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { apiClient } from "@/lib/api-client";

import type { OrganizationResponse } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";

export const UPDATE_MENU_SETTINGS_FORM_ID = "update-menu-settings-form";

interface UpdateMenuSettingsDialogProps {
  onUpdated: (organization: OrganizationResponse) => void;
  organization: OrganizationResponse;
}

const UpdateMenuSettingsDialog = ({
  onUpdated,
  organization,
}: UpdateMenuSettingsDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const {
    control,
    formState: { dirtyFields },
    handleSubmit,
    setValue,
  } = useForm<UpdateMenuSettingsForm>({
    defaultValues: {
      allowLocalMenuItems: organization.allowLocalMenuItems,
      allowLocalPricing: organization.allowLocalPricing,
    },
    resolver: zodResolver(menuSettingsFormSchema),
  });

  const values = useWatch({ control });

  const onSubmitHandler = async ({
    allowLocalMenuItems,
    allowLocalPricing,
  }: UpdateMenuSettingsForm) => {
    const changes = {
      ...(dirtyFields.allowLocalMenuItems && { allowLocalMenuItems }),
      ...(dirtyFields.allowLocalPricing && { allowLocalPricing }),
    };

    if (!Object.keys(changes).length) {
      closeDialog();

      return;
    }

    try {
      setDialog({ confirmLoading: true });

      const { data } = await apiClient.PATCH(
        "/api/organizations/{organizationId}/menu-settings",
        {
          params: { path: { organizationId: organization.id } },
          body: changes,
        },
      );

      enqueueSnackbar(
        tOrganizations("menuSettings.actions.updateMenuSettings.success", {
          name: organization.name,
        }),
        { variant: "success" },
      );

      closeDialog();

      if (data) onUpdated(data);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={UPDATE_MENU_SETTINGS_FORM_ID} onSubmit={onSubmit}>
      {MENU_SETTINGS.map((setting) => (
        <FormControl fullWidth key={setting}>
          <FormControlLabel
            control={
              <Switch
                checked={!!values[setting]}
                onChange={(_event, checked) =>
                  setValue(setting, checked, { shouldDirty: true })
                }
              />
            }
            label={tOrganizations(`menuSettings.${setting}.label`)}
          />
          <FormHelperText>
            {tOrganizations(`menuSettings.${setting}.helperText`)}
          </FormHelperText>
        </FormControl>
      ))}
    </FormBox>
  );
};

export default UpdateMenuSettingsDialog;
