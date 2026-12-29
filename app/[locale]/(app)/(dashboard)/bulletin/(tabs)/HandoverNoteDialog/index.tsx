"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";
import { useSWRConfig } from "swr";

import {
  type HandoverNoteForm,
  useHandoverNoteFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { CreateHandoverNoteDto } from "@/types/bulletin";

import { getHandoverNotesUrl } from "@/utils/bulletin";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const HANDOVER_NOTE_FORM_ID = "handover-note-form";

interface HandoverNoteDialogProps {
  organizationSlug: string;
}

const HandoverNoteDialog = ({ organizationSlug }: HandoverNoteDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tBulletin = useTranslations("bulletin.handovers");

  const { mutate } = useSWRConfig();

  const handoverNoteFormSchema = useHandoverNoteFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<HandoverNoteForm>({
    defaultValues: { content: "" },
    resolver: zodResolver(handoverNoteFormSchema),
  });

  const notesUrl = getHandoverNotesUrl(organizationSlug);

  const onSubmitHandler = async (values: HandoverNoteForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(notesUrl, {
        body: JSON.stringify(values satisfies CreateHandoverNoteDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      enqueueSnackbar(tBulletin("create.success"), { variant: "success" });

      closeDialog();

      await mutate(
        (key) => typeof key === "string" && key.startsWith(notesUrl),
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={HANDOVER_NOTE_FORM_ID} onSubmit={onSubmit}>
      <TextField
        error={!!errors.content}
        fullWidth
        helperText={errors.content?.message ?? tBulletin("privacyHint")}
        label={tBulletin("content")}
        minRows={3}
        multiline
        required
        {...register("content")}
      />
    </FormBox>
  );
};

export default HandoverNoteDialog;
