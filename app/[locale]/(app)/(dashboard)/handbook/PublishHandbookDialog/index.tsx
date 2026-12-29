"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import FormBox from "@/components/FormBox";
import HandbookChanges from "@/components/HandbookChanges";

import {
  FormControlLabel,
  FormHelperText,
  Switch,
  Typography,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { HandbookDraft, PublishHandbookDto } from "@/types/bulletin";

import { HANDBOOK_VERSIONS_URL } from "@/utils/bulletin";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";

export const PUBLISH_HANDBOOK_FORM_ID = "publish-handbook-form";

interface PublishHandbookDialogProps {
  draft: HandbookDraft;
  mutate: () => Promise<unknown>;
}

const PublishHandbookDialog = ({
  draft: { changes, publishedVersion, updatedAt },
  mutate,
}: PublishHandbookDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tBulletin = useTranslations("bulletin.editor");

  const isFirst = publishedVersion === null;

  const { control, handleSubmit, setValue } = useForm({
    defaultValues: { requiresRead: isFirst },
  });

  const requiresRead = useWatch({ control, name: "requiresRead" });

  const onSubmitHandler = async (values: { requiresRead: boolean }) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(HANDBOOK_VERSIONS_URL, {
        body: JSON.stringify({
          ...values,
          expectedUpdatedAt: updatedAt,
        } satisfies PublishHandbookDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      enqueueSnackbar(tBulletin("publish.success"), { variant: "success" });

      closeDialog();

      await mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      // 409 代表草稿已被改過，要先看過新內容才能發布
      if ((error as FetchError).status === 409) {
        closeDialog();

        await mutate();
      } else setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={PUBLISH_HANDBOOK_FORM_ID} onSubmit={onSubmit}>
      <Typography>
        {tBulletin(
          isFirst
            ? "publish.first"
            : changes.length
              ? "publish.changes"
              : "publish.orderOnly",
        )}
      </Typography>
      {!!changes.length && <HandbookChanges changes={changes} />}
      {!isFirst && (
        <div>
          <FormControlLabel
            control={
              <Switch
                checked={requiresRead}
                onChange={(_event, checked) =>
                  setValue("requiresRead", checked)
                }
              />
            }
            label={tBulletin("publish.requiresRead")}
          />
          <FormHelperText>
            {tBulletin("publish.requiresReadHint")}
          </FormHelperText>
        </div>
      )}
    </FormBox>
  );
};

export default PublishHandbookDialog;
