"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type UpdateMenuSectionForm,
  useUpdateMenuSectionFormSchema,
} from "./definitions";

import KitchenStationField from "@/app/[locale]/(app)/(dashboard)/menus/KitchenStationField";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import UploadAvatars from "@/components/UploadAvatars";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { apiClient } from "@/lib/api-client";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { MenuSection } from "@/types/menus";

import { getErrorMessage } from "@/utils/errors";
import { uploadImage } from "@/utils/images";
import { localize } from "@/utils/locale";

interface UpdateMenuSectionDialogProps {
  mutate: () => void;
  organizationSlug: string;
  section: MenuSection;
}

const UpdateMenuSectionDialog = ({
  mutate,
  organizationSlug,
  section,
}: UpdateMenuSectionDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const uploadKey = `update-menu-section-image-${section.id}`;
  const imageSrc = useUploadAvatarSrc(uploadKey, section.imageUrl);

  const updateMenuSectionFormSchema = useUpdateMenuSectionFormSchema();
  const {
    control,
    formState: { errors },
    handleSubmit,
    setValue,
  } = useForm<UpdateMenuSectionForm>({
    defaultValues: {
      name: section.name ?? {},
      description: section.description ?? {},
      kitchenStationId: section.kitchenStationId,
    },
    resolver: zodResolver(updateMenuSectionFormSchema),
  });

  const nameValue = useWatch({ control, name: "name" });
  const descriptionValue = useWatch({ control, name: "description" });
  const kitchenStationId = useWatch({
    control,
    name: "kitchenStationId",
  });

  const onSubmitHandler = async ({
    name,
    description,
    kitchenStationId,
  }: UpdateMenuSectionForm) => {
    try {
      setDialog({ confirmLoading: true });

      await apiClient.PATCH("/api/menu-sections/{sectionId}", {
        params: { path: { sectionId: section.id } },
        body: {
          name,
          description,
          ...(imageSrc !== (section.imageUrl || null) && {
            image:
              imageSrc &&
              (await uploadImage(
                `/api/organizations/${organizationSlug}/images/menuSection`,
                imageSrc,
              )),
          }),
          kitchenStationId,
        },
      });

      const displayName = localize(name, locale);

      enqueueSnackbar(
        tMenus("sections.actions.updateSection.success", { name: displayName }),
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
      <UploadAvatars
        aspectRatio="16/9"
        fullWidth
        initialSrc={section.imageUrl}
        shape="square"
        uploadKey={uploadKey}
      />
      <LocalizedTextFields
        fields={(lang) => [
          {
            error: !!errors.name?.[lang],
            fullWidth: true,
            helperText: errors.name?.[lang]?.message,
            label: tMenus("sections.name.label"),
            onChange: (event) =>
              setValue("name", { ...nameValue, [lang]: event.target.value }),
            placeholder: tMenus("sections.name.placeholder"),
            required: true,
            value: nameValue?.[lang] || "",
          },
          {
            error: !!errors.description?.[lang],
            fullWidth: true,
            helperText: errors.description?.[lang]?.message,
            label: `${tMenus("sections.description.label")} ${tCommon("optional")}`,
            maxRows: 4,
            multiline: true,
            onChange: (event) =>
              setValue("description", {
                ...descriptionValue,
                [lang]: event.target.value,
              }),
            placeholder: tMenus("sections.description.placeholder"),
            slotProps: { htmlInput: { maxLength: 160 } },
            value: descriptionValue?.[lang] || "",
          },
        ]}
      />
      <KitchenStationField
        onChange={(value) => setValue("kitchenStationId", value)}
        scope="section"
        value={kitchenStationId}
      />
    </FormBox>
  );
};

export default UpdateMenuSectionDialog;
