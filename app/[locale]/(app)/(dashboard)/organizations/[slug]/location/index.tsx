"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import useSWR from "swr";

import UpdateLocationDialog from "./UpdateLocationDialog";

import { toStoreDate } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import DetailsCard from "@/components/DetailsCard";
import LocationDetails, {
  hasLocationDetails,
} from "@/components/LocationDetails";
import SpecialHoursAffectedAlert from "@/components/SpecialHoursAffectedAlert";

import { Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { BusinessDay } from "@/types/inventory";
import type { ActiveOrganization, Organization } from "@/types/organizations";

interface OrganizationsSlugLocationProps {
  activeOrganization: ActiveOrganization;
  canUpdateLocation: boolean;
}

const OrganizationsSlugLocation = ({
  activeOrganization: initialActiveOrganization,
  canUpdateLocation,
}: OrganizationsSlugLocationProps) => {
  const [organization, setOrganization] = useState(initialActiveOrganization);

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const { data: businessDay, mutate: mutateBusinessDay } = useSWR<BusinessDay>(
    `/api/organizations/${organization.slug}/business-day`,
  );

  const handleLocationUpdated = (updated: Partial<Organization>) => {
    setOrganization((current) => ({ ...current, ...updated }));

    mutateBusinessDay();
  };

  const handleUpdateLocation = () => {
    setDialog({
      content: (
        <UpdateLocationDialog
          onUpdated={handleLocationUpdated}
          organization={organization}
        />
      ),
      formId: "update-location-form",
      open: true,
      title: tOrganizations("location.actions.updateLocation.title"),
    });
  };

  const hasLocation = hasLocationDetails(organization);

  return (
    <>
      <SpecialHoursAffectedAlert organizationSlug={organization.slug} />
      <DetailsCard
        action={
          canUpdateLocation
            ? {
                label: tOrganizations("location.actions.updateLocation.title"),
                onClick: handleUpdateLocation,
              }
            : undefined
        }
        empty={hasLocation ? undefined : tCommon("location.empty")}
      >
        {hasLocation && <LocationDetails organization={organization} />}
        {businessDay && (
          <Typography color="textSecondary" variant="body2">
            {tOrganizations("location.businessDay.value", {
              basis: tOrganizations(
                `location.businessDay.basis.${businessDay.basis}`,
              ),
              date: format.dateTime(
                toStoreDate(businessDay.date).toDate(),
                "date",
              ),
              startsAt: format.dateTime(
                new Date(businessDay.startsAt),
                "dateTime",
              ),
            })}
          </Typography>
        )}
      </DetailsCard>
    </>
  );
};

export default OrganizationsSlugLocation;
