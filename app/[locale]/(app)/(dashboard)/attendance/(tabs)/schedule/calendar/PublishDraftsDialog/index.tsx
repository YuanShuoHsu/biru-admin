"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type SyntheticEvent, useState } from "react";
import useSWR from "swr";

import FormBox from "@/components/FormBox";

import {
  Alert,
  Checkbox,
  FormControlLabel,
  LinearProgress,
  Typography,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceShiftDraft } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface PublishDraftsDialogProps {
  drafts: AttendanceShiftDraft[];
  onPublished: () => void;
  organizationSlug: string;
}

const PublishDraftsDialog = ({
  drafts,
  onPublished,
  organizationSlug,
}: PublishDraftsDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const path = attendancePath(organizationSlug, "org", "shift-drafts/publish");

  const assigned = drafts.filter(({ employeeId }) => employeeId);
  const shortStaffed = drafts.filter(({ employeeId }) => !employeeId);

  const [openedAt] = useState(() => Date.now());
  const claimable = shortStaffed.filter(
    ({ startsAt }) => Date.parse(startsAt) > openedAt,
  );
  const passedCount = shortStaffed.length - claimable.length;

  const [opensShortStaffed, setOpensShortStaffed] = useState(true);
  const canSkipShortStaffed = drafts.length > claimable.length;
  const opensClaimable =
    !!claimable.length && (opensShortStaffed || !canSkipShortStaffed);

  const ids = drafts
    .filter((draft) => opensClaimable || !claimable.includes(draft))
    .map(({ id }) => id);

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
        [
          ...(assigned.length
            ? [tAttendance("shiftDrafts.published", { count: assigned.length })]
            : []),
          ...(opensClaimable
            ? [
                tAttendance("shiftDrafts.publishedOpen", {
                  count: claimable.length,
                }),
              ]
            : []),
          ...(passedCount
            ? [tAttendance("shiftDrafts.passedRemoved", { count: passedCount })]
            : []),
        ].join(tCommon("middleDot")),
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
      {!!assigned.length && (
        <Typography>
          {tAttendance("shiftDrafts.publishHint", { count: assigned.length })}
        </Typography>
      )}
      {!!claimable.length && (
        <FormControlLabel
          control={
            <Checkbox
              checked={opensClaimable}
              disabled={!canSkipShortStaffed}
              onChange={(_, checked) => setOpensShortStaffed(checked)}
            />
          }
          label={tAttendance("shiftDrafts.openShortStaffed", {
            count: claimable.length,
          })}
        />
      )}
      {!!passedCount && (
        <Typography color="textSecondary" variant="body2">
          {tAttendance("shiftDrafts.passedHint", { count: passedCount })}
        </Typography>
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
