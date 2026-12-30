"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import {
  type HandbookSectionForm,
  useHandbookSectionFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { HandbookSection } from "@/types/bulletin";

import { getErrorMessage } from "@/utils/errors";

export const HANDBOOK_SECTION_FORM_ID = "handbook-section-form";

interface HandbookSectionDialogProps {
  onSave: (values: HandbookSectionForm) => Promise<void>;
  section?: HandbookSection;
}

const HandbookSectionDialog = ({
  onSave,
  section,
}: HandbookSectionDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tBulletin = useTranslations("bulletin.editor");

  const handbookSectionFormSchema = useHandbookSectionFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<HandbookSectionForm>({
    defaultValues: {
      content: section?.content ?? "",
      title: section?.title ?? "",
    },
    resolver: zodResolver(handbookSectionFormSchema),
  });

  const onSubmitHandler = async (values: HandbookSectionForm) => {
    try {
      setDialog({ confirmLoading: true });

      await onSave(values);

      enqueueSnackbar(tBulletin("saved"), { variant: "success" });

      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={HANDBOOK_SECTION_FORM_ID} onSubmit={onSubmit}>
      <TextField
        error={!!errors.title}
        fullWidth
        helperText={errors.title?.message}
        label={tBulletin("section.title")}
        required
        {...register("title")}
      />
      <TextField
        error={!!errors.content}
        fullWidth
        helperText={errors.content?.message ?? tBulletin("section.contentHint")}
        label={tBulletin("section.content")}
        minRows={10}
        multiline
        required
        {...register("content")}
      />
    </FormBox>
  );
};

export default HandbookSectionDialog;
