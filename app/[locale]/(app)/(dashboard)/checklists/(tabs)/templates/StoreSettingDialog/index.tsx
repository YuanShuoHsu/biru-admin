"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import {
  type StoreSettingForm,
  useStoreSettingFormSchema,
} from "./definitions";

import ChecklistItemFields from "../ChecklistItemFields";
import {
  toItemForm,
  toItemInput,
} from "../ChecklistTemplateDialog/definitions";

import CheckboxesGroup from "@/components/CheckboxesGroup";
import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  FormControlLabel,
  FormHelperText,
  Switch,
  Typography,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  ChecklistTemplate,
  UpdateStoreChecklistTemplateDto,
} from "@/types/checklists";

import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";

interface StoreSettingDialogProps {
  mutate: () => Promise<unknown>;
  template: ChecklistTemplate;
  templatesUrl: string;
}

const StoreSettingDialog = ({
  mutate,
  template,
  templatesUrl,
}: StoreSettingDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tChecklists = useTranslations("checklists.templates");

  const brandItems = template.items.filter(({ isStoreItem }) => !isStoreItem);

  const form = useForm<StoreSettingForm>({
    defaultValues: {
      enabled: template.enabled,
      includedItemIds: brandItems
        .filter(({ excluded }) => !excluded)
        .map(({ id }) => id),
      items: template.items
        .filter(({ isStoreItem }) => isStoreItem)
        .map(toItemForm),
    },
    resolver: zodResolver(useStoreSettingFormSchema()),
  });
  const { control, handleSubmit, setValue } = form;

  const [enabled, includedItemIds] = useWatch({
    control,
    name: ["enabled", "includedItemIds"],
  });

  const onSubmitHandler = async ({
    enabled,
    includedItemIds,
    items,
  }: StoreSettingForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher<ChecklistTemplate>(
        `${templatesUrl}/${template.id}/store-setting`,
        {
          body: JSON.stringify({
            enabled,
            excludedItemIds: brandItems
              .filter(({ id }) => !includedItemIds.includes(id))
              .map(({ id }) => id),
            expectedStoreUpdatedAt: template.storeUpdatedAt,
            items: items.map(toItemInput),
          } satisfies UpdateStoreChecklistTemplateDto),
          headers: { "Content-Type": "application/json" },
          method: "PUT",
        },
      );

      enqueueSnackbar(tChecklists("actions.update.success"), {
        variant: "success",
      });

      closeDialog();

      await mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      // 409 代表這間門市的調整已被改過，對話框內是開啟時的舊內容，重送只會再被拒絕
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
      <FormBox id="checklist-store-setting-form" onSubmit={onSubmit}>
        <FormControlLabel
          control={
            <Switch
              checked={enabled}
              onChange={(_event, checked) => setValue("enabled", checked)}
            />
          }
          label={tChecklists("storeSetting.enabled")}
        />
        <FormHelperText>{tChecklists("items.startedHint")}</FormHelperText>
        <CheckboxesGroup
          helperText={tChecklists("storeSetting.brandItems.hint")}
          label={tChecklists("storeSetting.brandItems.label")}
          onChange={(_event, value) => setValue("includedItemIds", value)}
          options={brandItems.map(({ id, label }) => ({
            children: null,
            label,
            value: id,
          }))}
          value={includedItemIds}
        />
        <Typography variant="subtitle2">
          {tChecklists("storeSetting.storeItems.label")}
        </Typography>
        <FormHelperText>
          {tChecklists("storeSetting.storeItems.hint")}
        </FormHelperText>
        <ChecklistItemFields />
      </FormBox>
    </FormProvider>
  );
};

export default StoreSettingDialog;
