"use client";

import { useTranslations } from "next-intl";
import useSWR from "swr";

import AvailabilityDialog from "../AvailabilityDialog";

import { useAvailabilityLabels } from "@/hooks/useAvailabilityLabels";

import {
  Alert,
  Button,
  Card,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceAvailability } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";

const ContentStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(2),
}));

interface AvailabilityCardProps {
  availability: AttendanceAvailability;
  organizationSlug: string;
}

const AvailabilityCard = ({
  availability: initialAvailability,
  organizationSlug,
}: AvailabilityCardProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const { exceptionLabels, weeklyLabels } = useAvailabilityLabels();

  const { data: availability = initialAvailability, mutate } =
    useSWR<AttendanceAvailability>(
      attendancePath(organizationSlug, "me", "availability"),
      { fallbackData: initialAvailability },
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

  const sections = [
    {
      empty: tAttendance("availability.weeklyEmpty"),
      key: "weekly",
      label: tAttendance("availability.weekly"),
      lines: weeklyLabels(availability.weekly),
    },
    {
      empty: tAttendance("availability.exceptionsEmpty"),
      key: "exceptions",
      label: tAttendance("availability.exceptions"),
      lines: exceptionLabels(availability.exceptions),
    },
  ];

  return (
    <Card variant="outlined">
      <CardContent>
        <ContentStack>
          <Typography variant="h6">
            {tAttendance("availability.label")}
          </Typography>
          {availability.weekly.length ? (
            <Typography color="textSecondary" variant="body2">
              {tAttendance("availability.hint")}
            </Typography>
          ) : (
            <Alert severity="warning">{tAttendance("availability.hint")}</Alert>
          )}
          {sections.map(({ empty, key, label, lines }) => (
            <div key={key}>
              <Typography color="textSecondary" variant="body2">
                {label}
              </Typography>
              {(lines.length ? lines : [empty]).map((line) => (
                <Typography key={line}>{line}</Typography>
              ))}
            </div>
          ))}
          <Button onClick={handleUpdateAvailability} variant="outlined">
            {tAttendance("availability.actions.update")}
          </Button>
        </ContentStack>
      </CardContent>
    </Card>
  );
};

export default AvailabilityCard;
