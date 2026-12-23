"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type SubmitEvent } from "react";

import BatchSkippedList from "../BatchSkippedList";

import FormBox from "@/components/FormBox";

import { List, ListItem, ListItemText } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceBatchResult } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const StyledList = styled(List)({
  maxHeight: 320,
  overflowY: "auto",
});

interface CancelShiftsDialogProps {
  labels: Record<string, string>;
  mutate: () => void;
  organizationSlug: string;
}

const CancelShiftsDialog = ({
  labels,
  mutate,
  organizationSlug,
}: CancelShiftsDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    setDialog({ confirmLoading: true });

    try {
      const { skipped, succeeded } = await fetcher<AttendanceBatchResult>(
        attendancePath(organizationSlug, "org", "shifts/cancel"),
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: Object.keys(labels) }),
        },
      );

      if (succeeded.length)
        enqueueSnackbar(
          tAttendance("batch.succeeded", { count: succeeded.length }),
          { variant: "success" },
        );

      mutate();

      if (skipped.length)
        setDialog({
          content: <BatchSkippedList labels={labels} skipped={skipped} />,
          formId: undefined,
          showConfirm: false,
          title: tAttendance("batch.skipped", { count: skipped.length }),
        });
      else closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setDialog({ confirmLoading: false });
    }
  };

  return (
    <FormBox id="attendance-cancel-shifts-form" onSubmit={handleSubmit}>
      <StyledList dense disablePadding>
        {Object.entries(labels).map(([id, label]) => (
          <ListItem disableGutters key={id}>
            <ListItemText primary={label} />
          </ListItem>
        ))}
      </StyledList>
    </FormBox>
  );
};

export default CancelShiftsDialog;
