"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import OrganizationSelectOption from "@/components/OrganizationSelectOption";
import OrganizationSelectStatusChip from "@/components/OrganizationSelectStatusChip";
import OrganizationSelectValue from "@/components/OrganizationSelectValue";

import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";

import { usePathname, useRouter } from "@/i18n/navigation";

import type { Organization, OrganizationResponse } from "@/types/organizations";

import { MenuItem, TextField, styled } from "@mui/material";

import { getHref } from "@/utils/href";

export const StyledTextField = styled(TextField)(({ theme }) => ({
  [theme.breakpoints.up("sm")]: {
    width: theme.spacing(30),
  },
}));

const VIEW_QUERY_KEYS = [
  "customerPeriod",
  "date",
  "groupBy",
  "metric",
  "month",
  "period",
  "range",
  "since",
  "tab",
  "until",
  "view",
  "year",
];

interface OrganizationSelectProps {
  organizations: Pick<
    Organization | OrganizationResponse,
    "closedAt" | "id" | "name" | "slug"
  >[];
  organizationSlug: string;
  readOnly?: boolean;
}

const OrganizationSelect = ({
  organizations,
  organizationSlug,
  readOnly = false,
}: OrganizationSelectProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const tCommon = useTranslations("common");

  const currentOrganization = organizations.find(
    ({ slug }) => slug === organizationSlug,
  );

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    router.push(
      getHref(pathname, {
        ...Object.fromEntries(
          VIEW_QUERY_KEYS.map((key) => [key, searchParams.get(key)]),
        ),
        organization: event.target.value,
        ...(searchParams.has("page") && DEFAULT_PAGINATION_QUERY),
      }),
    );
  };

  return (
    <StyledTextField
      fullWidth
      label={tCommon("organization.label")}
      select={!readOnly}
      size="small"
      slotProps={{
        input: readOnly
          ? {
              endAdornment: currentOrganization && (
                <OrganizationSelectStatusChip
                  organization={currentOrganization}
                />
              ),
              readOnly: true,
            }
          : undefined,
        inputLabel: { shrink: true },
        select: readOnly
          ? undefined
          : {
              displayEmpty: true,
              renderValue: () =>
                currentOrganization ? (
                  <OrganizationSelectValue organization={currentOrganization} />
                ) : (
                  <em>{tCommon("organization.placeholder")}</em>
                ),
            },
      }}
      value={
        readOnly
          ? currentOrganization?.name || ""
          : currentOrganization?.slug || ""
      }
      onChange={readOnly ? undefined : handleChange}
    >
      {readOnly
        ? null
        : [
            <MenuItem disabled key="" value="">
              <em>{tCommon("organization.placeholder")}</em>
            </MenuItem>,
            ...organizations.map((organization) => (
              <MenuItem key={organization.id} value={organization.slug}>
                <OrganizationSelectOption organization={organization} />
              </MenuItem>
            )),
          ]}
    </StyledTextField>
  );
};

export default OrganizationSelect;
