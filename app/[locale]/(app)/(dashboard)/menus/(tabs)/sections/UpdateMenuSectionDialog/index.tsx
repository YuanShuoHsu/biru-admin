"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import KitchenStationField from "@/app/[locale]/(app)/(dashboard)/menus/KitchenStationField";

import FormBox from "@/components/FormBox";

import { apiClient } from "@/lib/api-client";

import {
  DialogContentText,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Switch,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { StoreCatalogSection } from "@/types/catalog";

import { getErrorMessage } from "@/utils/errors";
import { localize } from "@/utils/locale";

type SectionSettingsForm = Pick<
  StoreCatalogSection["settings"],
  "hidden" | "kitchenStationId"
>;

interface UpdateMenuSectionDialogProps {
  mutate: () => void;
  organizationSlug: string;
  section: StoreCatalogSection;
}

const UpdateMenuSectionDialog = ({
  mutate,
  organizationSlug,
  section,
}: UpdateMenuSectionDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tMenus = useTranslations("menus");

  const name = localize(section.name, locale);

  const {
    control,
    formState: { dirtyFields },
    handleSubmit,
    setValue,
  } = useForm<SectionSettingsForm>({
    defaultValues: {
      hidden: section.settings.hidden,
      kitchenStationId: section.settings.kitchenStationId,
    },
  });

  const hidden = useWatch({ control, name: "hidden" });
  const kitchenStationId = useWatch({ control, name: "kitchenStationId" });

  const onSubmitHandler = async ({
    hidden,
    kitchenStationId,
  }: SectionSettingsForm) => {
    const changes = {
      ...(dirtyFields.hidden && { hidden }),
      ...(dirtyFields.kitchenStationId && { kitchenStationId }),
    };

    if (!Object.keys(changes).length) {
      closeDialog();

      return;
    }

    try {
      setDialog({ confirmLoading: true });

      await apiClient.PUT(
        "/api/organizations/{organizationSlug}/catalog-sections/{catalogSectionId}/settings",
        {
          params: { path: { catalogSectionId: section.id, organizationSlug } },
          body: changes,
        },
      );

      enqueueSnackbar(
        tMenus("sections.actions.updateSection.success", { name }),
        { variant: "success" },
      );

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="update-section-form" onSubmit={onSubmit}>
      <DialogContentText>{name}</DialogContentText>
      <FormControl fullWidth>
        <FormControlLabel
          control={
            <Switch
              checked={hidden}
              onChange={(_event, checked) =>
                setValue("hidden", checked, { shouldDirty: true })
              }
            />
          }
          label={tMenus("sections.hidden.label")}
        />
        <FormHelperText>{tMenus("sections.hidden.helperText")}</FormHelperText>
      </FormControl>
      <KitchenStationField
        onChange={(value) =>
          setValue("kitchenStationId", value, { shouldDirty: true })
        }
        scope="section"
        value={kitchenStationId}
      />
    </FormBox>
  );
};

export default UpdateMenuSectionDialog;
