"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type UpdateMenuForm, useUpdateMenuFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import UploadAvatars from "@/components/UploadAvatars";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { apiClient } from "@/lib/api-client";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Menu } from "@/types/menus";

import { getErrorMessage } from "@/utils/errors";
import { uploadImage } from "@/utils/images";
import { localize, toLocalizedFormValue } from "@/utils/locale";

interface UpdateMenuDialogProps {
  menu: Menu;
  mutate: () => void;
  organizationSlug: string;
}

const UpdateMenuDialog = ({
  menu,
  mutate,
  organizationSlug,
}: UpdateMenuDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const uploadKey = `update-menu-image-${menu.id}`;
  const imageSrc = useUploadAvatarSrc(uploadKey, menu.imageUrl);

  const updateMenuFormSchema = useUpdateMenuFormSchema();
  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    setValue,
  } = useForm<UpdateMenuForm>({
    defaultValues: {
      description: toLocalizedFormValue(menu.description),
      image: menu.imageUrl ?? "",
      name: menu.name ?? {},
    },
    resolver: zodResolver(updateMenuFormSchema),
  });

  const nameValue = useWatch({ control, name: "name" });
  const descriptionValue = useWatch({ control, name: "description" });

  const onSubmitHandler = async ({ name, description }: UpdateMenuForm) => {
    const displayName = localize(name, locale);

    try {
      setDialog({ confirmLoading: true });

      const changes = {
        ...(dirtyFields.description && { description }),
        ...(dirtyFields.name && { name }),
        ...(imageSrc !== (menu.imageUrl || null) && {
          image:
            imageSrc &&
            (await uploadImage(
              `/api/organizations/${organizationSlug}/images/menu`,
              imageSrc,
            )),
        }),
      };

      if (!Object.keys(changes).length) {
        closeDialog();

        return;
      }

      await apiClient.PATCH("/api/menus/{menuId}", {
        params: { path: { menuId: menu.id } },
        body: changes,
      });

      enqueueSnackbar(
        tMenus("settings.actions.save.success", { name: displayName }),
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
    <FormBox id="update-menu-form" onSubmit={onSubmit}>
      <UploadAvatars
        aspectRatio="16/9"
        fullWidth
        initialSrc={menu.imageUrl ?? undefined}
        shape="square"
        uploadKey={uploadKey}
      />
      <LocalizedTextFields
        fields={(lang) => [
          {
            error: !!errors.name?.[lang],
            fullWidth: true,
            helperText: errors.name?.[lang]?.message,
            label: tMenus("name.label"),
            onChange: (event) =>
              setValue(
                "name",
                { ...nameValue, [lang]: event.target.value },
                { shouldDirty: true },
              ),
            placeholder: tMenus("name.placeholder"),
            required: true,
            value: nameValue?.[lang] || "",
          },
          {
            error: !!errors.description?.[lang],
            fullWidth: true,
            helperText: errors.description?.[lang]?.message,
            label: `${tMenus("description.label")} ${tCommon("optional")}`,
            maxRows: 4,
            multiline: true,
            onChange: (event) =>
              setValue(
                "description",
                { ...descriptionValue, [lang]: event.target.value },
                { shouldDirty: true },
              ),
            placeholder: tMenus("description.placeholder"),
            slotProps: { htmlInput: { maxLength: 160 } },
            value: descriptionValue?.[lang] || "",
          },
        ]}
      />
    </FormBox>
  );
};

export default UpdateMenuDialog;
