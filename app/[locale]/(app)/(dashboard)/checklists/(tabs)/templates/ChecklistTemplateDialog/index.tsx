"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import {
  type ChecklistTemplateForm,
  EMPTY_ITEM,
  toItemForm,
  toItemInput,
  useChecklistTemplateFormSchema,
} from "./definitions";

import ChecklistItemFields from "../ChecklistItemFields";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  FormControlLabel,
  FormHelperText,
  MenuItem,
  Switch,
  TextField,
  Typography,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { checklistTimingValues } from "@/types/api";
import type {
  ChecklistTemplate,
  CreateChecklistTemplateDto,
  UpdateChecklistTemplateDto,
} from "@/types/checklists";

import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";

interface ChecklistTemplateDialogProps {
  mutate: () => Promise<unknown>;
  template?: ChecklistTemplate;
  templatesUrl: string;
}

const ChecklistTemplateDialog = ({
  mutate,
  template,
  templatesUrl,
}: ChecklistTemplateDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tChecklists = useTranslations("checklists.templates");

  const checklistTemplateFormSchema = useChecklistTemplateFormSchema();

  const form = useForm<ChecklistTemplateForm>({
    defaultValues: {
      enabled: template?.enabled ?? true,
      items: template?.items.map(toItemForm) ?? [EMPTY_ITEM],
      name: template?.name ?? "",
      timing: template?.timing ?? "opening",
    },
    resolver: zodResolver(checklistTemplateFormSchema),
  });
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = form;

  const [enabled, timing] = useWatch({ control, name: ["enabled", "timing"] });

  const onSubmitHandler = async (values: ChecklistTemplateForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher<ChecklistTemplate>(
        template ? `${templatesUrl}/${template.id}` : templatesUrl,
        {
          body: JSON.stringify({
            expectedUpdatedAt: template?.updatedAt,
            enabled: values.enabled,
            items: values.items.map(toItemInput),
            name: values.name,
            timing: values.timing,
          } satisfies CreateChecklistTemplateDto & UpdateChecklistTemplateDto),
          headers: { "Content-Type": "application/json" },
          method: template ? "PATCH" : "POST",
        },
      );

      enqueueSnackbar(
        tChecklists(
          template ? "actions.update.success" : "actions.create.success",
        ),
        { variant: "success" },
      );

      closeDialog();

      await mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      // 409 代表範本已被改過，對話框內是開啟時的舊內容，重送只會再被拒絕
      if ((error as FetchError).status === 409) {
        closeDialog();

        await mutate();
      } else setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormProvider {...form}>
      <FormBox id="checklist-template-form" onSubmit={onSubmit}>
        <TextField
          error={!!errors.name}
          fullWidth
          helperText={errors.name?.message}
          label={tChecklists("name")}
          required
          {...register("name")}
        />
        <TextField
          fullWidth
          label={tChecklists("timing.label")}
          onChange={(event) =>
            setValue(
              "timing",
              event.target.value as ChecklistTemplateForm["timing"],
            )
          }
          select
          value={timing}
        >
          {checklistTimingValues.map((value) => (
            <MenuItem key={value} value={value}>
              {tChecklists(`timing.${value}`)}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Switch
              checked={enabled}
              onChange={(_event, checked) => setValue("enabled", checked)}
            />
          }
          label={tChecklists("enabled")}
        />
        <Typography variant="subtitle2">
          {tChecklists("items.label")}
        </Typography>
        {template && (
          <FormHelperText>{tChecklists("items.startedHint")}</FormHelperText>
        )}
        {errors.items?.message && (
          <FormHelperText error>{errors.items.message}</FormHelperText>
        )}
        <ChecklistItemFields />
      </FormBox>
    </FormProvider>
  );
};

export default ChecklistTemplateDialog;
