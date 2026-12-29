"use client";

import { useTranslations } from "next-intl";
import useSWR from "swr";

import { MAX_PAGE_SIZE } from "@/constants/pagination";

import {
  Alert,
  Button,
  LinearProgress,
  List,
  ListItemButton,
  ListItemText,
  Typography,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceMember } from "@/types/attendance";

import { getAttendanceMembers } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";

interface AddEmployeeDialogProps {
  canInvite: boolean;
  onSelect: (member: AttendanceMember) => void;
  organizationSlug: string;
}

const AddEmployeeDialog = ({
  canInvite,
  onSelect,
  organizationSlug,
}: AddEmployeeDialogProps) => {
  const { closeDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const {
    data: { members } = { members: [] },
    error,
    isLoading,
  } = useSWR(["unconfigured-members", organizationSlug], ([, slug]) =>
    getAttendanceMembers(slug, {
      filterField: "status",
      filterOperator: "is",
      filterValue: "unconfigured",
      pageSize: MAX_PAGE_SIZE,
      sortBy: "name",
      sortDirection: "asc",
    }),
  );

  if (isLoading) return <LinearProgress />;
  if (error) return <Alert severity="error">{getErrorMessage(error)}</Alert>;

  return (
    <>
      <Typography>
        {tAttendance(
          members.length
            ? "employees.actions.add.choose"
            : "employees.actions.add.empty",
        )}
      </Typography>
      {!!members.length && (
        <List>
          {members.map((member) => (
            <ListItemButton
              key={member.userId}
              onClick={() => onSelect(member)}
            >
              <ListItemText primary={member.name} secondary={member.email} />
            </ListItemButton>
          ))}
        </List>
      )}
      <Alert
        action={
          canInvite && (
            <Button
              color="inherit"
              href={`/organizations/${organizationSlug}/invitations`}
              onClick={closeDialog}
              size="small"
            >
              {tAttendance("employees.actions.add.invite")}
            </Button>
          )
        }
        severity="info"
      >
        {tAttendance("employees.actions.add.inviteHint")}
      </Alert>
    </>
  );
};

export default AddEmployeeDialog;
