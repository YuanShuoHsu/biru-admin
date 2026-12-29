"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import UpdateOpeningDialog, {
  UPDATE_OPENING_FORM_ID,
} from "./UpdateOpeningDialog";

import { toStoreDate } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import DetailsCard from "@/components/DetailsCard";

import { Chip } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrganizationResponse } from "@/types/organizations";

interface OrganizationsSlugOpeningProps {
  canUpdateOpening: boolean;
  organization: OrganizationResponse;
}

const OrganizationsSlugOpening = ({
  canUpdateOpening,
  organization: initialOrganization,
}: OrganizationsSlugOpeningProps) => {
  const [organization, setOrganization] = useState(initialOrganization);

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tOrganizations = useTranslations("organizations");

  const handleUpdateOpening = () => {
    setDialog({
      content: (
        <UpdateOpeningDialog
          onUpdated={setOrganization}
          organization={organization}
        />
      ),
      formId: UPDATE_OPENING_FORM_ID,
      open: true,
      title: tOrganizations("opening.actions.updateOpening.title"),
    });
  };

  const { comingSoon, openingDate } = organization;

  return (
    <DetailsCard
      action={
        canUpdateOpening
          ? {
              label: tOrganizations("opening.actions.updateOpening.title"),
              onClick: handleUpdateOpening,
            }
          : undefined
      }
      items={[
        {
          key: "comingSoon",
          label: tOrganizations("status.label"),
          value: (
            <Chip
              color={comingSoon ? "info" : "success"}
              label={tOrganizations(
                comingSoon ? "status.comingSoon" : "status.open",
              )}
              size="small"
            />
          ),
        },
        {
          key: "openingDate",
          label: tOrganizations("opening.openingDate.label"),
          value: openingDate
            ? format.dateTime(toStoreDate(openingDate).toDate(), "date")
            : tOrganizations("opening.openingDate.empty"),
        },
      ]}
    />
  );
};

export default OrganizationsSlugOpening;
