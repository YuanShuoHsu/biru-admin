"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";

import CollapsibleCard from "../../../../CollapsibleCard";

import { REQUEST_STATUS_COLORS } from "@/constants/attendance";

import {
  Button,
  Chip,
  DialogContentText,
  List,
  ListItem,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceParentalReturn } from "@/types/attendance";

import { attendancePath, formatPeriod } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ReturnListItem = styled(ListItem)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const ReturnStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  flex: 1,
  gap: theme.spacing(0.5),
}));

interface ReturnsCardProps {
  mutate: () => void;
  organizationSlug: string;
  parentalReturns: AttendanceParentalReturn[];
}

const ReturnsCard = ({
  mutate,
  organizationSlug,
  parentalReturns,
}: ReturnsCardProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const handleWithdraw = ({ employeeName, id }: AttendanceParentalReturn) =>
    setDialog({
      cancelText: tAttendance("keep"),
      confirmText: tAttendance("withdraw"),
      content: (
        <DialogContentText>
          {tAttendance.rich("parentalReturns.withdrawConfirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
            name: employeeName,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(
            attendancePath(
              organizationSlug,
              "org",
              `return-requests/${id}/withdraw`,
            ),
            { method: "PATCH" },
          );

          enqueueSnackbar(
            tAttendance("parentalReturns.withdrawn", { name: employeeName }),
            { variant: "success" },
          );
          mutate();
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }
      },
      open: true,
      title: tAttendance("withdraw"),
    });

  return (
    <CollapsibleCard
      count={parentalReturns.length}
      defaultExpanded={parentalReturns.some(
        ({ status }) => status === "pending",
      )}
      title={tAttendance("parentalReturns.label")}
    >
      <List aria-label={tAttendance("parentalReturns.label")} disablePadding>
        {parentalReturns.map((parentalReturn, index) => (
          <ReturnListItem
            disableGutters
            divider={index < parentalReturns.length - 1}
            key={parentalReturn.id}
          >
            <ReturnStack>
              <Typography>
                {tAttendance("returnsAt")}{" "}
                {format.dateTime(new Date(parentalReturn.returnsAt), "date")}
              </Typography>
              {[
                `${tAttendance("originalLeavePeriod")}: ${formatPeriod(
                  format,
                  parentalReturn.originalStartsAt,
                  parentalReturn.originalEndsAt,
                  "dateTime",
                )}`,
                `${tAttendance("reason.label")}: ${parentalReturn.reason}`,
                ...(parentalReturn.reviewReason
                  ? [
                      `${tAttendance("reviewReason")}: ${parentalReturn.reviewReason}`,
                    ]
                  : []),
              ].map((note) => (
                <Typography color="textSecondary" key={note} variant="body2">
                  {note}
                </Typography>
              ))}
              <Chip
                color={REQUEST_STATUS_COLORS[parentalReturn.status]}
                label={tAttendance(`status.options.${parentalReturn.status}`)}
                size="small"
              />
            </ReturnStack>
            {parentalReturn.status === "pending" && (
              <Button
                onClick={() => handleWithdraw(parentalReturn)}
                size="small"
                variant="outlined"
              >
                {tAttendance("withdraw")}
              </Button>
            )}
          </ReturnListItem>
        ))}
      </List>
    </CollapsibleCard>
  );
};

export default ReturnsCard;
