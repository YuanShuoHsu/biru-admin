"use client";

import { useFormatter, useTranslations } from "next-intl";

import { DialogContentText, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { AttendanceOpenShift } from "@/types/attendance";

import { formatScheduledShift } from "@/utils/attendance";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

interface OpenShiftDetailsProps {
  canClose: boolean;
  openShift: AttendanceOpenShift;
}

const OpenShiftDetails = ({ canClose, openShift }: OpenShiftDetailsProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const { claims, releasedByName, teamName } = openShift;

  return (
    <StyledStack>
      <Typography>
        {[
          formatScheduledShift(format, openShift),
          ...(teamName ? [teamName] : []),
          tAttendance("openShifts.claims", { count: claims }),
        ].join(tCommon("middleDot"))}
      </Typography>
      <DialogContentText>
        {releasedByName
          ? tAttendance("openShifts.releasedBy", { name: releasedByName })
          : tAttendance("openShifts.unassigned")}
      </DialogContentText>
      {canClose && (
        <DialogContentText>
          {tAttendance("openShifts.closeHint")}
        </DialogContentText>
      )}
    </StyledStack>
  );
};

export default OpenShiftDetails;
