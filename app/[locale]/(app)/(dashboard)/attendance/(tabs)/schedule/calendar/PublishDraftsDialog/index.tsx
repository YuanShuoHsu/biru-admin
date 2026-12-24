"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { SyntheticEvent } from "react";
import useSWR from "swr";

import FormBox from "@/components/FormBox";

import { Alert, LinearProgress, Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceShiftDraft } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface PublishDraftsDialogProps {
  drafts: AttendanceShiftDraft[];
  onPublished: () => void;
  organizationSlug: string;
  shortStaffedCount: number;
}

const PublishDraftsDialog = ({
  drafts,
  onPublished,
  organizationSlug,
  shortStaffedCount,
}: PublishDraftsDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const path = attendancePath(organizationSlug, "org", "shift-drafts/publish");
  const ids = drafts.map(({ id }) => id);

  const publish = (dryRun: boolean) =>
    fetcher(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dryRun, ids }),
    });

  const { error, isLoading, mutate } = useSWR(
    [path, ...ids],
    () => publish(true),
    {
      onError: () => undefined,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    },
  );

  const onSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();

    setDialog({ confirmLoading: true });

    try {
      await publish(false);

      enqueueSnackbar(
        tAttendance("shiftDrafts.published", { count: drafts.length }),
        { variant: "success" },
      );

      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });

      mutate();
    }

    onPublished();
  };

  return (
    <FormBox id="attendance-publish-drafts-form" onSubmit={onSubmit}>
      <Typography>
        {tAttendance("shiftDrafts.publishHint", { count: drafts.length })}
      </Typography>
      {!!shortStaffedCount && (
        <Alert severity="warning">
          {tAttendance("shiftDrafts.shortStaffedKept", {
            count: shortStaffedCount,
          })}
        </Alert>
      )}
      {isLoading && <LinearProgress />}
      {error && (
        <Alert severity="error">
          {tAttendance("shiftDrafts.conflict", {
            reason: getErrorMessage(error),
          })}
        </Alert>
      )}
    </FormBox>
  );
};

export default PublishDraftsDialog;
