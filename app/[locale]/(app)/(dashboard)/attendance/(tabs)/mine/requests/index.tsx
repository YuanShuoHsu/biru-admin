"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import useSWR from "swr";

import BalancesCard from "../../../BalancesCard";
import ChildrenCard from "./ChildrenCard";
import {
  ALL_ROWS_QUERY,
  LATEST_OVERTIME_QUERY,
  SWAP_INVITATIONS_QUERY,
} from "./definitions";
import LeaveDialog from "./LeaveDialog";
import NoticesCard from "./NoticesCard";
import RequestsCard, { needsReply, type RequestAction } from "./RequestsCard";
import ReturnDialog from "./ReturnDialog";
import ReturnsCard from "./ReturnsCard";

import { useAttendancePages } from "@/hooks/useAttendancePages";

import { Add } from "@mui/icons-material";
import { Alert, Button, DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceAnnualLeaveNotice,
  AttendanceLeaveBalance,
  AttendanceLeaveBalancePage,
  AttendanceLeaveCase,
  AttendanceLeaveCasePage,
  AttendanceLeaveType,
  AttendanceParentalChild,
  AttendanceParentalReturn,
  AttendanceParentalReturnPage,
  AttendanceRequest,
  AttendanceRequestPage,
} from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import {
  attendancePath,
  formatCounterpartShift,
  formatScheduledShift,
  getStatutoryLeaveName,
} from "@/utils/attendance";
import { getGridSearchParams } from "@/utils/dataGrid";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface RequestsProps {
  balances?: AttendanceLeaveBalance[];
  enabled?: boolean;
  isEmployee?: boolean;
  leaveCases?: AttendanceLeaveCase[];
  leaveTypes?: AttendanceLeaveType[];
  loading?: boolean;
  notices?: AttendanceAnnualLeaveNotice[];
  organization?: Organization;
  overtime?: AttendanceRequest[];
  parentalChildren?: AttendanceParentalChild[];
  parentalReturns?: AttendanceParentalReturn[];
  requests?: AttendanceRequestPage;
  swapInvitations?: AttendanceRequest[];
  terminated?: boolean;
}

const Requests = ({
  balances: initialBalances = [],
  enabled = false,
  isEmployee = false,
  leaveCases: initialLeaveCases = [],
  leaveTypes = [],
  loading = false,
  notices = [],
  organization,
  overtime: initialOvertime = [],
  parentalChildren = [],
  parentalReturns: initialParentalReturns = [],
  requests: initialRequests,
  swapInvitations: initialSwapInvitations = [],
  terminated = false,
}: RequestsProps) => {
  const organizationSlug = organization?.slug ?? "";

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const pathOf = (
    resource: string,
    query: Parameters<typeof getGridSearchParams>[0] = ALL_ROWS_QUERY,
  ) =>
    `${attendancePath(organizationSlug, "me", resource)}?${getGridSearchParams(query)}`;

  const {
    mutate: mutateRequests,
    rows: requests,
    ...requestPages
  } = useAttendancePages(
    enabled || terminated
      ? attendancePath(organizationSlug, "me", "requests")
      : undefined,
    {},
    initialRequests,
  );
  const {
    data: { data: swapInvitations } = { data: initialSwapInvitations },
    mutate: mutateSwapInvitations,
  } = useSWR<Pick<AttendanceRequestPage, "data">>(
    enabled && pathOf("requests", SWAP_INVITATIONS_QUERY),
    { fallbackData: { data: initialSwapInvitations } },
  );
  const {
    data: { data: overtime } = { data: initialOvertime },
    mutate: mutateOvertime,
  } = useSWR<Pick<AttendanceRequestPage, "data">>(
    enabled && pathOf("requests", LATEST_OVERTIME_QUERY),
    { fallbackData: { data: initialOvertime } },
  );
  const {
    data: { data: balances } = { data: initialBalances },
    mutate: mutateBalances,
  } = useSWR<Pick<AttendanceLeaveBalancePage, "data">>(
    isEmployee && pathOf("leave-balances"),
    { fallbackData: { data: initialBalances } },
  );
  const {
    data: { data: leaveCases } = { data: initialLeaveCases },
    mutate: mutateLeaveCases,
  } = useSWR<Pick<AttendanceLeaveCasePage, "data">>(
    isEmployee && pathOf("leave-cases"),
    { fallbackData: { data: initialLeaveCases } },
  );
  const {
    data: { data: parentalReturns } = { data: initialParentalReturns },
    mutate: mutateParentalReturns,
  } = useSWR<Pick<AttendanceParentalReturnPage, "data">>(
    isEmployee && pathOf("return-requests"),
    { fallbackData: { data: initialParentalReturns } },
  );

  const mutateAll = () => {
    void mutateRequests();
    void mutateSwapInvitations();
    void mutateOvertime();
    void mutateBalances();
    void mutateLeaveCases();
    void mutateParentalReturns();
  };

  const requestsToReply = enabled
    ? [...swapInvitations, ...overtime].filter(needsReply)
    : [];
  const requestIdsToReply = new Set(requestsToReply.map(({ id }) => id));

  const handleCreateLeave = () =>
    setDialog({
      confirmText: tAttendance("submitRequest"),
      content: (
        <LeaveDialog
          leaveCases={leaveCases}
          leaveTypes={leaveTypes}
          mutate={mutateAll}
          organizationSlug={organizationSlug}
        />
      ),
      formId: "attendance-leave-form",
      open: true,
      title: tAttendance("requests.actions.create"),
    });

  const handleReturn = (request: AttendanceRequest) =>
    setDialog({
      confirmText: tAttendance("submitRequest"),
      content: (
        <ReturnDialog
          mutate={mutateAll}
          organizationSlug={organizationSlug}
          request={request}
        />
      ),
      formId: "attendance-return-form",
      open: true,
      title: tAttendance("parentalReturn"),
    });

  const handleWithdraw = (
    action: "cancelLeave" | "cancelOvertime" | "cancelRelease" | "withdraw",
    {
      endsAt,
      id,
      kind,
      leaveTypeName,
      leaveTypeStatutoryKind,
      startsAt,
    }: AttendanceRequest,
  ) => {
    const values = {
      name:
        leaveTypeName && leaveTypeStatutoryKind
          ? getStatutoryLeaveName(tAttendance, {
              name: leaveTypeName,
              statutoryKind: leaveTypeStatutoryKind,
            })
          : tAttendance(`kind.options.${kind}`),
      period: format.dateTimeRange(
        new Date(startsAt),
        new Date(endsAt),
        "dateTime",
      ),
    };

    setDialog({
      cancelText: tAttendance("keep"),
      confirmText: tAttendance(action),
      content: (
        <DialogContentText>
          {tAttendance.rich(`requests.actions.${action}.confirm`, {
            ...values,
            bold: (chunks) => <strong>{chunks}</strong>,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(
            attendancePath(organizationSlug, "org", `requests/${id}/withdraw`),
            { method: "PATCH" },
          );

          enqueueSnackbar(
            tAttendance(`requests.actions.${action}.success`, values),
            { variant: "success" },
          );
          mutateAll();
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), {
            variant: "error",
          });
        }
      },
      open: true,
      title: tAttendance(action),
    });
  };

  const handleReviewRevocation = (
    { endsAt, id, kind, revocationReason, startsAt }: AttendanceRequest,
    status: "approved" | "rejected",
  ) => {
    const action =
      status === "approved" ? "approveRevocation" : "rejectRevocation";

    const values = {
      name: tAttendance(`kind.options.${kind}`),
      period: format.dateTimeRange(
        new Date(startsAt),
        new Date(endsAt),
        "dateTime",
      ),
    };

    setDialog({
      content: (
        <>
          <DialogContentText>
            {tAttendance.rich(`requests.actions.${action}.confirm`, {
              ...values,
              bold: (chunks) => <strong>{chunks}</strong>,
            })}
          </DialogContentText>
          <DialogContentText>
            {tAttendance("revocationNote", {
              reason: revocationReason ?? "",
            })}
          </DialogContentText>
        </>
      ),
      onConfirm: async () => {
        try {
          await fetcher(
            attendancePath(
              organizationSlug,
              "org",
              `requests/${id}/revocation`,
            ),
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status }),
            },
          );

          enqueueSnackbar(
            tAttendance(`requests.actions.${action}.success`, values),
            { variant: "success" },
          );
          mutateAll();
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), {
            variant: "error",
          });
        }
      },
      open: true,
      title: tAttendance(action),
    });
  };

  const handleReviewSwap = (
    request: AttendanceRequest,
    status: "approved" | "rejected",
  ) => {
    const action = status === "approved" ? "approveSwap" : "rejectSwap";

    const values = {
      name: request.employeeName,
      ownPeriod: formatCounterpartShift(format, request),
      period: formatScheduledShift(format, request),
    };

    setDialog({
      content: (
        <>
          <DialogContentText>
            {tAttendance.rich(`requests.actions.${action}.confirm`, {
              ...values,
              bold: (chunks) => <strong>{chunks}</strong>,
            })}
          </DialogContentText>
          <DialogContentText>{request.reason}</DialogContentText>
        </>
      ),
      onConfirm: async () => {
        try {
          await fetcher(
            attendancePath(
              organizationSlug,
              "org",
              `shift-swaps/${request.id}/counterpart`,
            ),
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status }),
            },
          );

          enqueueSnackbar(
            tAttendance(`requests.actions.${action}.success`, values),
            { variant: "success" },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), {
            variant: "error",
          });
        }

        mutateAll();
      },
      open: true,
      title: tAttendance(action),
    });
  };

  const handleAction = (action: RequestAction, request: AttendanceRequest) => {
    switch (action) {
      case "approveRevocation":
        return handleReviewRevocation(request, "approved");
      case "approveSwap":
        return handleReviewSwap(request, "approved");
      case "parentalReturn":
        return handleReturn(request);
      case "rejectRevocation":
        return handleReviewRevocation(request, "rejected");
      case "rejectSwap":
        return handleReviewSwap(request, "rejected");
      default:
        return handleWithdraw(action, request);
    }
  };

  return (
    <>
      {!loading && !enabled && (
        <Alert severity="info">
          {tAttendance(
            terminated ? "requests.terminated" : "errors.employeeNotEnabled",
          )}
        </Alert>
      )}
      {!!requestsToReply.length && (
        <RequestsCard
          onAction={handleAction}
          requests={requestsToReply}
          title={tAttendance("requests.needsReply")}
        />
      )}
      {(loading || enabled || terminated) && (
        <RequestsCard
          {...requestPages}
          action={
            enabled && (
              <Button
                onClick={handleCreateLeave}
                startIcon={<Add />}
                variant="contained"
              >
                {tAttendance("requests.actions.create")}
              </Button>
            )
          }
          empty={tAttendance("requests.empty")}
          loading={loading}
          onAction={handleAction}
          requests={requests.filter(({ id }) => !requestIdsToReply.has(id))}
          terminated={terminated}
          title={tAttendance("requests.mine")}
        />
      )}
      {(loading || isEmployee) && (
        <BalancesCard
          balances={balances}
          leaveCases={leaveCases}
          loading={loading}
          parentalChildren={parentalChildren}
        />
      )}
      {!!parentalReturns.length && (
        <ReturnsCard
          mutate={mutateAll}
          organizationSlug={organizationSlug}
          parentalReturns={parentalReturns}
        />
      )}
      {!!notices.length && (
        <NoticesCard
          currency={organization?.currency ?? ""}
          notices={notices}
        />
      )}
      {!!parentalChildren.length && (
        <ChildrenCard parentalChildren={parentalChildren} />
      )}
    </>
  );
};

export default Requests;
