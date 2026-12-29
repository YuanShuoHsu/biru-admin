"use client";

import { useTranslations } from "next-intl";

import AvailabilityCard from "./AvailabilityCard";
import { getMyShiftsQuery } from "./definitions";
import OpenShiftsCard from "./OpenShiftsCard";
import PunchCard from "./PunchCard";
import ReleaseDialog from "./ReleaseDialog";
import ShiftsCard, { type ShiftAction } from "./ShiftsCard";
import StaffMealsCard from "./StaffMealsCard";
import SwapDialog from "./SwapDialog";
import CorrectionDialog from "../../../CorrectionDialog";
import EventsDialogContent from "../../../EventsDialogContent";
import OvertimeDialog from "../../../OvertimeDialog";
import LeaveDialog from "../requests/LeaveDialog";

import { useAttendancePages } from "@/hooks/useAttendancePages";

import { Alert, Grid } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceAvailability,
  AttendanceClaimableShift,
  AttendanceLeaveCase,
  AttendanceLeaveType,
  AttendanceShift,
  AttendanceShiftPage,
} from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";

interface MineProps {
  availability?: AttendanceAvailability;
  enabled?: boolean;
  leaveCases?: AttendanceLeaveCase[];
  leaveTypes?: AttendanceLeaveType[];
  loading?: boolean;
  openShifts?: AttendanceClaimableShift[];
  organizationSlug?: string;
  past?: AttendanceShiftPage;
  punchableShifts?: AttendanceShift[];
  terminated?: boolean;
  upcoming?: AttendanceShiftPage;
}

const Mine = ({
  availability,
  enabled = false,
  leaveCases = [],
  leaveTypes = [],
  loading = false,
  openShifts,
  organizationSlug = "",
  past: initialPast,
  punchableShifts = [],
  terminated = false,
  upcoming: initialUpcoming,
}: MineProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const shiftsPath = attendancePath(organizationSlug, "me", "shifts");

  const {
    mutate: mutateUpcoming,
    rows: upcomingShifts,
    ...upcoming
  } = useAttendancePages(
    enabled ? shiftsPath : undefined,
    getMyShiftsQuery("upcoming"),
    initialUpcoming,
  );
  const {
    mutate: mutatePast,
    rows: pastShifts,
    ...past
  } = useAttendancePages(
    enabled || terminated ? shiftsPath : undefined,
    getMyShiftsQuery(terminated ? "all" : "past"),
    initialPast,
  );

  const mutateShifts = () => {
    void mutateUpcoming();
    void mutatePast();
  };

  const handleAction = (action: ShiftAction, shift: AttendanceShift) => {
    const dialogProps = { mutate: mutateShifts, organizationSlug, shift };

    switch (action) {
      case "correction":
        return setDialog({
          confirmText: tAttendance("submitRequest"),
          content: <CorrectionDialog {...dialogProps} />,
          formId: "attendance-correction-form",
          open: true,
          title: tAttendance("kind.options.correction"),
        });
      case "leave":
        return setDialog({
          confirmText: tAttendance("submitRequest"),
          content: (
            <LeaveDialog
              {...dialogProps}
              leaveCases={leaveCases}
              leaveTypes={leaveTypes}
            />
          ),
          formId: "attendance-leave-form",
          open: true,
          title: tAttendance("requests.actions.create"),
        });
      case "overtime":
        return setDialog({
          confirmText: tAttendance("submitRequest"),
          content: <OvertimeDialog {...dialogProps} />,
          formId: "attendance-overtime-form",
          open: true,
          title: tAttendance("kind.options.overtime"),
        });
      case "release":
        return setDialog({
          confirmText: tAttendance("submitRequest"),
          content: <ReleaseDialog {...dialogProps} />,
          formId: "attendance-release-form",
          open: true,
          title: tAttendance("kind.options.release"),
        });
      case "swap":
        return setDialog({
          confirmText: tAttendance("submitRequest"),
          content: <SwapDialog {...dialogProps} />,
          formId: "attendance-swap-form",
          open: true,
          title: tAttendance("kind.options.swap"),
        });
      case "viewEvents":
        return setDialog({
          content: <EventsDialogContent shift={shift} />,
          open: true,
          showConfirm: false,
          title: tAttendance("events"),
        });
    }
  };

  return (
    <>
      {loading || enabled ? (
        <>
          <PunchCard
            loading={loading}
            onPunched={mutateShifts}
            organizationSlug={organizationSlug}
            shifts={punchableShifts}
          />
          <ShiftsCard
            {...upcoming}
            empty={tAttendance("mine.upcomingEmpty")}
            loading={loading}
            onAction={handleAction}
            shifts={upcomingShifts}
            title={tAttendance("mine.fromToday")}
          />
        </>
      ) : (
        <Alert severity="info">
          {tAttendance(
            terminated ? "mine.terminated" : "errors.employeeNotEnabled",
          )}
        </Alert>
      )}
      {openShifts && (
        <OpenShiftsCard
          openShifts={openShifts}
          organizationSlug={organizationSlug}
        />
      )}
      {(availability || enabled) && (
        <Grid container spacing={2}>
          {availability && (
            <Grid size={{ xs: 12, md: 6 }}>
              <AvailabilityCard
                availability={availability}
                organizationSlug={organizationSlug}
              />
            </Grid>
          )}
          {enabled && (
            <Grid size={{ xs: 12, md: 6 }}>
              <StaffMealsCard organizationSlug={organizationSlug} />
            </Grid>
          )}
        </Grid>
      )}
      {(loading || enabled || terminated) && (
        <ShiftsCard
          {...past}
          empty={tAttendance("mine.pastEmpty")}
          loading={loading}
          onAction={handleAction}
          shifts={pastShifts}
          terminated={terminated}
          title={tAttendance("mine.past")}
        />
      )}
    </>
  );
};

export default Mine;
