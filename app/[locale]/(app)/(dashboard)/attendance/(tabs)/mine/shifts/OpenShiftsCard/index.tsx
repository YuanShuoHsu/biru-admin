"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import useSWR from "swr";

import {
  Button,
  Card,
  CardContent,
  Chip,
  DialogContentText,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceClaimableShift } from "@/types/attendance";

import { attendancePath, formatScheduledShift } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ContentStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const OpenShiftListItem = styled(ListItem)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface OpenShiftsCardProps {
  openShifts: AttendanceClaimableShift[];
  organizationSlug: string;
}

const OpenShiftsCard = ({
  openShifts: initialOpenShifts,
  organizationSlug,
}: OpenShiftsCardProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const { data: openShifts = initialOpenShifts, mutate } = useSWR<
    AttendanceClaimableShift[]
  >(attendancePath(organizationSlug, "me", "open-shifts"), {
    fallbackData: initialOpenShifts,
  });

  const handleClaim = (openShift: AttendanceClaimableShift) => {
    const period = formatScheduledShift(format, openShift);

    setDialog({
      content: (
        <DialogContentText>
          {tAttendance.rich("openShifts.claimConfirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
            period,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(
            attendancePath(
              organizationSlug,
              "org",
              `open-shifts/${openShift.id}/claims`,
            ),
            { method: "POST" },
          );

          enqueueSnackbar(tAttendance("openShifts.claimSuccess", { period }), {
            variant: "success",
          });
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }

        mutate();
      },
      open: true,
      title: tAttendance("kind.options.claim"),
    });
  };

  if (!openShifts.length) return null;

  return (
    <Card variant="outlined">
      <CardContent>
        <ContentStack>
          <Typography variant="h6">{tAttendance("mine.openShifts")}</Typography>
          <Typography color="textSecondary" variant="body2">
            {tAttendance("openShifts.hint")}
          </Typography>
          <List aria-label={tAttendance("mine.openShifts")} disablePadding>
            {openShifts.map((openShift, index) => (
              <OpenShiftListItem
                disableGutters
                divider={index < openShifts.length - 1}
                key={openShift.id}
              >
                <ListItemText
                  primary={formatScheduledShift(format, openShift)}
                  secondary={openShift.teamName}
                />
                {openShift.claimId ? (
                  <Chip
                    label={tAttendance("openShifts.claimed")}
                    size="small"
                  />
                ) : (
                  <Button
                    onClick={() => handleClaim(openShift)}
                    size="small"
                    variant="outlined"
                  >
                    {tAttendance("openShifts.claim")}
                  </Button>
                )}
              </OpenShiftListItem>
            ))}
          </List>
        </ContentStack>
      </CardContent>
    </Card>
  );
};

export default OpenShiftsCard;
