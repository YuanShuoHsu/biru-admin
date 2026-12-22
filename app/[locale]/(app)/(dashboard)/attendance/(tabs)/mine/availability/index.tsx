"use client";

import { useTranslations } from "next-intl";
import useSWR from "swr";

import AvailabilityDialog from "./AvailabilityDialog";

import DetailsCard from "@/components/DetailsCard";

import { useAvailabilityLabels } from "@/hooks/useAvailabilityLabels";

import { Alert, Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceAvailability } from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import { attendancePath } from "@/utils/attendance";

interface MyAvailabilityProps {
  availability?: AttendanceAvailability;
  organization: Organization;
}

const MyAvailability = ({
  availability: initialAvailability,
  organization: { slug: organizationSlug },
}: MyAvailabilityProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const { exceptionLabels, weeklyLabels } = useAvailabilityLabels();

  const { data: availability, mutate } = useSWR<AttendanceAvailability>(
    initialAvailability &&
      attendancePath(organizationSlug, "me", "availability"),
    { fallbackData: initialAvailability },
  );

  if (!availability)
    return (
      <Alert severity="info">{tAttendance("errors.employeeNotEnabled")}</Alert>
    );

  const handleUpdateAvailability = () =>
    setDialog({
      confirmText: tAttendance("save"),
      content: (
        <AvailabilityDialog
          availability={availability}
          mutate={mutate}
          organizationSlug={organizationSlug}
        />
      ),
      formId: "attendance-availability-form",
      maxWidth: "md",
      open: true,
      title: tAttendance("availability.actions.update"),
    });

  const lines = (labels: string[], empty: string) =>
    (labels.length ? labels : [empty]).map((label) => (
      <Typography key={label}>{label}</Typography>
    ));

  return (
    <>
      <Alert severity={availability.weekly.length ? "info" : "warning"}>
        {tAttendance("availability.hint")}
      </Alert>
      <DetailsCard
        action={{
          label: tAttendance("availability.actions.update"),
          onClick: handleUpdateAvailability,
        }}
        items={[
          {
            key: "weekly",
            label: tAttendance("availability.weekly"),
            value: lines(
              weeklyLabels(availability.weekly),
              tAttendance("availability.weeklyEmpty"),
            ),
          },
          {
            key: "exceptions",
            label: tAttendance("availability.exceptions"),
            value: lines(
              exceptionLabels(availability.exceptions),
              tAttendance("availability.exceptionsEmpty"),
            ),
          },
        ]}
      />
    </>
  );
};

export default MyAvailability;
