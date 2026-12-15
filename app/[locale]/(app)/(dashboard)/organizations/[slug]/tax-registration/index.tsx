"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import UpdateTaxRegistrationDialog from "./UpdateTaxRegistrationDialog";

import { toStoreDate } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import DetailsCard from "@/components/DetailsCard";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { TaxRegistration } from "@/types/organizations";

const DATE_FIELDS = [
  "taxSuspendedFrom",
  "taxResumedOn",
  "taxDeregisteredOn",
] as const;

interface OrganizationsSlugTaxRegistrationProps {
  canUpdate: boolean;
  organizationSlug: string;
  taxRegistration: TaxRegistration;
}

const OrganizationsSlugTaxRegistration = ({
  canUpdate,
  organizationSlug,
  taxRegistration: initialTaxRegistration,
}: OrganizationsSlugTaxRegistrationProps) => {
  const [taxRegistration, setTaxRegistration] = useState(
    initialTaxRegistration,
  );

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tOrganizations = useTranslations("organizations");

  const handleUpdate = () =>
    setDialog({
      content: (
        <UpdateTaxRegistrationDialog
          onUpdated={setTaxRegistration}
          organizationSlug={organizationSlug}
          taxRegistration={taxRegistration}
        />
      ),
      formId: "update-tax-registration-form",
      open: true,
      title: tOrganizations("taxRegistration.update"),
    });

  return (
    <DetailsCard
      action={
        canUpdate
          ? {
              label: tOrganizations("taxRegistration.update"),
              onClick: handleUpdate,
            }
          : undefined
      }
      items={[
        {
          key: "taxId",
          label: tOrganizations("taxRegistration.taxId.label"),
          value:
            taxRegistration.taxId ?? tOrganizations("taxRegistration.notSet"),
        },
        ...DATE_FIELDS.map((field) => {
          const value = taxRegistration[field];

          return {
            key: field,
            label: tOrganizations(`taxRegistration.${field}.label`),
            value: value
              ? format.dateTime(toStoreDate(value).toDate(), "date")
              : tOrganizations("taxRegistration.notSet"),
          };
        }),
      ]}
    />
  );
};

export default OrganizationsSlugTaxRegistration;
