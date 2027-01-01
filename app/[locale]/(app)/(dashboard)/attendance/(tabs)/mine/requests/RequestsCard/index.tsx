"use client";

import dayjs from "dayjs";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import RequestStatusChips from "../../../../RequestStatusChips";

import {
  Button,
  Card,
  CardContent,
  LinearProgress,
  List,
  ListItem,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { AttendanceRequest } from "@/types/attendance";

import {
  formatPeriod,
  formatShiftSwap,
  getReviewReason,
  getStatutoryLeaveName,
  isRevocationPending,
  isSwapInvitation,
  isUpcomingOvertime,
  isUpcomingRelease,
} from "@/utils/attendance";

const ContentStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(1),
}));

const StyledList = styled(List)({
  width: "100%",
});

const RequestListItem = styled(ListItem)(({ theme }) => ({
  alignItems: "flex-start",
  flexDirection: "column",
  gap: theme.spacing(1),
  [theme.breakpoints.up("sm")]: {
    alignItems: "center",
    flexDirection: "row",
  },
}));

const RequestStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(0.5),
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const HeaderStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  justifyContent: "space-between",
  width: "100%",
}));

const LoadingProgress = styled(LinearProgress)({
  width: "100%",
});

export type RequestAction =
  | "approveRevocation"
  | "approveSwap"
  | "cancelLeave"
  | "cancelOvertime"
  | "cancelRelease"
  | "parentalReturn"
  | "rejectRevocation"
  | "rejectSwap"
  | "withdraw";

export const needsReply = (request: AttendanceRequest) =>
  isRevocationPending(request) || isSwapInvitation(request);

const getActions = (
  request: AttendanceRequest,
  terminated: boolean,
): RequestAction[] => {
  const { earliestReturnsAt, endsAt, kind, status } = request;

  if (status !== "approved")
    return !terminated && isSwapInvitation(request)
      ? ["approveSwap", "rejectSwap"]
      : status === "pending" || status === "counterpartPending"
        ? ["withdraw"]
        : [];

  if (terminated) return [];

  if (isRevocationPending(request))
    return ["approveRevocation", "rejectRevocation"];
  if (isUpcomingOvertime(request)) return ["cancelOvertime"];
  if (isUpcomingRelease(request)) return ["cancelRelease"];
  if (kind !== "leave") return [];

  return [
    ...(earliestReturnsAt && dayjs(endsAt).isAfter(dayjs())
      ? ["parentalReturn" as const]
      : []),
    "cancelLeave",
  ];
};

interface RequestsCardProps {
  action?: ReactNode;
  empty?: string;
  hasMore?: boolean;
  loading?: boolean;
  loadingMore?: boolean;
  onAction: (action: RequestAction, request: AttendanceRequest) => void;
  onLoadMore?: () => void;
  requests: AttendanceRequest[];
  terminated?: boolean;
  title: string;
}

const RequestsCard = ({
  action,
  empty,
  hasMore = false,
  loading = false,
  loadingMore = false,
  onAction,
  onLoadMore,
  requests,
  terminated = false,
  title,
}: RequestsCardProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const notesOf = (request: AttendanceRequest) => {
    const reviewReason = getReviewReason(tAttendance, request);

    return [
      formatShiftSwap(tAttendance, format, request),
      request.reason && `${tAttendance("reason.label")}: ${request.reason}`,
      reviewReason && `${tAttendance("reviewReason")}: ${reviewReason}`,
      request.revocationReason &&
        tAttendance("revocationNote", { reason: request.revocationReason }),
    ].filter((note) => note != null && note !== "");
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <ContentStack>
          <HeaderStack direction="row">
            <Typography variant="h6">{title}</Typography>
            {action}
          </HeaderStack>
          {requests.length ? (
            <StyledList aria-label={title} disablePadding>
              {requests.map((request, index) => (
                <RequestListItem
                  disableGutters
                  divider={index < requests.length - 1}
                  key={request.id}
                >
                  <RequestStack>
                    <Typography>
                      {request.leaveTypeName && request.leaveTypeStatutoryKind
                        ? getStatutoryLeaveName(tAttendance, {
                            name: request.leaveTypeName,
                            statutoryKind: request.leaveTypeStatutoryKind,
                          })
                        : tAttendance(`kind.options.${request.kind}`)}
                    </Typography>
                    <Typography variant="body2">
                      {formatPeriod(
                        format,
                        request.startsAt,
                        request.endsAt,
                        "dateTime",
                      )}
                    </Typography>
                    {notesOf(request).map((note) => (
                      <Typography
                        color="textSecondary"
                        key={note}
                        variant="body2"
                      >
                        {note}
                      </Typography>
                    ))}
                    {request.returnPending && (
                      <Typography color="textSecondary" variant="body2">
                        {tAttendance("errors.parentalReturnPending")}
                      </Typography>
                    )}
                    <RequestStatusChips request={request} />
                  </RequestStack>
                  {!request.returnPending && (
                    <ActionsStack direction="row">
                      {getActions(request, terminated).map((action) => (
                        <Button
                          key={action}
                          onClick={() => onAction(action, request)}
                          size="small"
                          variant={
                            action.startsWith("approve")
                              ? "contained"
                              : "outlined"
                          }
                        >
                          {tAttendance(action)}
                        </Button>
                      ))}
                    </ActionsStack>
                  )}
                </RequestListItem>
              ))}
            </StyledList>
          ) : loading ? (
            <LoadingProgress />
          ) : (
            <Typography color="textSecondary">{empty}</Typography>
          )}
          {hasMore && (
            <Button loading={loadingMore} onClick={onLoadMore}>
              {tAttendance("mine.showMore")}
            </Button>
          )}
        </ContentStack>
      </CardContent>
    </Card>
  );
};

export default RequestsCard;
