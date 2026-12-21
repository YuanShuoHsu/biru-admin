"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import KitchenStationField from "@/app/[locale]/(app)/(dashboard)/menus/KitchenStationField";

import FormBox from "@/components/FormBox";

import { apiClient } from "@/lib/api-client";

import { DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { MenuSection } from "@/types/menus";

import { getErrorMessage } from "@/utils/errors";
import { localize } from "@/utils/locale";

interface UpdateMenuSectionDialogProps {
  mutate: () => void;
  section: MenuSection;
}

const UpdateMenuSectionDialog = ({
  mutate,
  section,
}: UpdateMenuSectionDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tMenus = useTranslations("menus");

  const { control, handleSubmit, setValue } = useForm<
    Pick<MenuSection, "kitchenStationId">
  >({ defaultValues: { kitchenStationId: section.kitchenStationId } });

  const kitchenStationId = useWatch({ control, name: "kitchenStationId" });

  const onSubmitHandler = async ({
    kitchenStationId,
  }: Pick<MenuSection, "kitchenStationId">) => {
    try {
      setDialog({ confirmLoading: true });

      await apiClient.PATCH("/api/menu-sections/{sectionId}", {
        params: { path: { sectionId: section.id } },
        body: { kitchenStationId },
      });

      enqueueSnackbar(
        tMenus("sections.actions.updateSection.success", {
          name: localize(section.name, locale),
        }),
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
      <DialogContentText>{tMenus("catalogNotice")}</DialogContentText>
      <KitchenStationField
        onChange={(value) => setValue("kitchenStationId", value)}
        scope="section"
        value={kitchenStationId}
      />
    </FormBox>
  );
};

export default UpdateMenuSectionDialog;
