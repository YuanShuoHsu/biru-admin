"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import UpdateMenuSettingsDialog, {
  UPDATE_MENU_SETTINGS_FORM_ID,
} from "./UpdateMenuSettingsDialog";
import { MENU_SETTINGS } from "./UpdateMenuSettingsDialog/definitions";

import DetailsCard from "@/components/DetailsCard";

import { Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrganizationResponse } from "@/types/organizations";

interface OrganizationsSlugMenuSettingsProps {
  canUpdateMenuSettings: boolean;
  organization: OrganizationResponse;
}

const OrganizationsSlugMenuSettings = ({
  canUpdateMenuSettings,
  organization: initialOrganization,
}: OrganizationsSlugMenuSettingsProps) => {
  const [organization, setOrganization] = useState(initialOrganization);

  const { setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const handleUpdateMenuSettings = () => {
    setDialog({
      content: (
        <UpdateMenuSettingsDialog
          onUpdated={setOrganization}
          organization={organization}
        />
      ),
      formId: UPDATE_MENU_SETTINGS_FORM_ID,
      open: true,
      title: tOrganizations("menuSettings.actions.updateMenuSettings.title"),
    });
  };

  return (
    <DetailsCard
      action={
        canUpdateMenuSettings
          ? {
              label: tOrganizations(
                "menuSettings.actions.updateMenuSettings.title",
              ),
              onClick: handleUpdateMenuSettings,
            }
          : undefined
      }
      items={MENU_SETTINGS.map((setting) => ({
        key: setting,
        label: tOrganizations(`menuSettings.${setting}.label`),
        value: (
          <>
            {tOrganizations(
              organization[setting]
                ? "menuSettings.status.allowed"
                : "menuSettings.status.notAllowed",
            )}
            <Typography color="textSecondary" variant="body2">
              {tOrganizations(`menuSettings.${setting}.helperText`)}
            </Typography>
          </>
        ),
      }))}
    />
  );
};

export default OrganizationsSlugMenuSettings;
