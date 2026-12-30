"use client";

import { useTranslations } from "next-intl";

import StoreTravelsDialog from "./StoreTravelsDialog";

import DetailsCard from "@/components/DetailsCard";

import { Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceStoreTravel } from "@/types/attendance";

interface StoreTravelsProps {
  organizationSlug: string;
  storeTravels: AttendanceStoreTravel[];
}

const StoreTravels = ({
  organizationSlug,
  storeTravels,
}: StoreTravelsProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const handleUpdate = () =>
    setDialog({
      confirmText: tAttendance("save"),
      content: (
        <StoreTravelsDialog
          organizationSlug={organizationSlug}
          storeTravels={storeTravels}
        />
      ),
      formId: "attendance-store-travels-form",
      open: true,
      title: tAttendance("storeTravels.update"),
    });

  return (
    <DetailsCard
      action={{
        label: tAttendance("storeTravels.update"),
        onClick: handleUpdate,
      }}
      items={storeTravels.map(
        ({ minutes, organizationId, organizationName }) => ({
          key: organizationId,
          label: tAttendance("storeTravels.to", { store: organizationName }),
          value:
            minutes === null
              ? tAttendance("storeTravels.none")
              : tAttendance("storeTravels.minutes", { minutes }),
        }),
      )}
    >
      <Typography color="textSecondary" variant="body2">
        {tAttendance("storeTravels.hint")}
      </Typography>
    </DetailsCard>
  );
};

export default StoreTravels;
