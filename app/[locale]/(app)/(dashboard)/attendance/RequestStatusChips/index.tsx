import { useTranslations } from "next-intl";

import { REQUEST_STATUS_COLORS } from "@/constants/attendance";

import { Chip, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { AttendanceRequest } from "@/types/attendance";

import { isRevocationPending } from "@/utils/attendance";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
  height: "100%",
}));

interface RequestStatusChipsProps {
  request: AttendanceRequest;
}

const RequestStatusChips = ({ request }: RequestStatusChipsProps) => {
  const tAttendance = useTranslations("attendance");

  const { kind, openShiftStatus, revocationStatus, status } = request;

  const revocationVisible =
    revocationStatus === "pending"
      ? isRevocationPending(request)
      : status === (revocationStatus === "approved" ? "cancelled" : "approved");

  return (
    <StyledStack direction="row">
      <Chip
        color={REQUEST_STATUS_COLORS[status]}
        label={tAttendance(`status.options.${status}`)}
        size="small"
      />
      {revocationStatus && revocationVisible && (
        <Chip
          color={revocationStatus === "pending" ? "warning" : "default"}
          label={tAttendance(`revocationStatus.options.${revocationStatus}`)}
          size="small"
          variant="outlined"
        />
      )}
      {kind === "release" && status === "approved" && openShiftStatus && (
        <Chip
          color={openShiftStatus === "filled" ? "success" : "default"}
          label={tAttendance(`openShifts.status.${openShiftStatus}`)}
          size="small"
          variant="outlined"
        />
      )}
    </StyledStack>
  );
};

export default RequestStatusChips;
