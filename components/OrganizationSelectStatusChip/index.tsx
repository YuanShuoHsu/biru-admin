"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useNow, useTranslations } from "next-intl";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { usePublicOrganizations } from "@/hooks/organizations";

import { Chip, type ChipProps } from "@mui/material";

import type { Organization, OrganizationResponse } from "@/types/organizations";

import { isOpenAt } from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

interface OrganizationSelectStatusChipProps {
  organization: Pick<Organization | OrganizationResponse, "id"> &
    Partial<Pick<Organization | OrganizationResponse, "closedAt">>;
}

const OrganizationSelectStatusChip = ({
  organization: { closedAt, id },
}: OrganizationSelectStatusChipProps) => {
  const format = useFormatter();
  const now = dayjs(useNow({ updateInterval: 60_000 })).tz(STORE_TIMEZONE);

  const tCommon = useTranslations("common");

  const { data: organizations } = usePublicOrganizations();
  const store = organizations?.find((organization) => organization.id === id);

  const getStatus = (): Pick<
    ChipProps,
    "color" | "label" | "variant"
  > | null => {
    if (closedAt)
      return {
        label: tCommon("organization.status.closed"),
        variant: "outlined",
      };
    if (!store) return null;

    const { comingSoon, openingDate, openingHours, specialHours } = store;
    if (comingSoon)
      return {
        color: "info",
        label: openingDate
          ? tCommon("organization.status.opensOn", {
              date: format.dateTime(
                dayjs.tz(openingDate, STORE_TIMEZONE).toDate(),
                { day: "numeric", month: "long", timeZone: STORE_TIMEZONE },
              ),
            })
          : tCommon("organization.status.comingSoon"),
      };

    return isOpenAt(openingHours ?? "", now, specialHours)
      ? { color: "success", label: tCommon("organization.status.open") }
      : { label: tCommon("organization.status.offHours") };
  };

  const status = getStatus();

  return status && <Chip size="small" {...status} />;
};

export default OrganizationSelectStatusChip;
