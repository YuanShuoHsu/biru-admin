"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type DiningRulesSource,
  diningRulesSourceValues,
  type UpdateMenuForm,
  useUpdateMenuFormSchema,
} from "./definitions";

import DiningRulesFields from "@/components/DiningRulesFields";
import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import StyledFormControlLabel from "@/components/StyledFormControlLabel";
import UploadAvatars from "@/components/UploadAvatars";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { apiClient } from "@/lib/api-client";

import {
  Alert,
  FormControl,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Menu } from "@/types/menus";

import { getErrorMessage } from "@/utils/errors";
import { uploadImage } from "@/utils/images";
import { toLocalizedFormValue } from "@/utils/locale";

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

  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const uploadKey = `update-menu-image-${menu.id}`;
  const imageSrc = useUploadAvatarSrc(uploadKey, menu.imageUrl);

  const { diningRules } = menu;

  const updateMenuFormSchema = useUpdateMenuFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<UpdateMenuForm>({
    defaultValues: {
      description: toLocalizedFormValue(diningRules.description),
      extraDiningRules: toLocalizedFormValue(menu.extraDiningRules),
      name: toLocalizedFormValue(diningRules.name),
      source: diningRules.followsBrand ? "brand" : "own",
    },
    resolver: zodResolver(updateMenuFormSchema),
  });

  const [description, extraDiningRules, name, source] = useWatch({
    control,
    name: ["description", "extraDiningRules", "name", "source"],
  });

  const onSubmitHandler = async ({
    description,
    extraDiningRules,
    name,
    source,
  }: UpdateMenuForm) => {
    try {
      setDialog({ confirmLoading: true });

      const changes = {
        ...(source === "brand" &&
          !diningRules.followsBrand && { description: null }),
        ...(source === "brand" &&
          dirtyFields.extraDiningRules && { extraDiningRules }),
        ...(source === "own" &&
          (dirtyFields.source ||
            dirtyFields.description ||
            dirtyFields.name) && {
            description,
            name,
          }),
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

      enqueueSnackbar(tMenus("diningRules.success"), { variant: "success" });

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
      <FormControl>
        <FormLabel>{tMenus("diningRules.source.label")}</FormLabel>
        <RadioGroup
          onChange={(_event, value) =>
            setValue("source", value as DiningRulesSource, {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            })
          }
          value={source}
        >
          {diningRulesSourceValues.map((value) => (
            <StyledFormControlLabel
              checked={source === value}
              control={<Radio />}
              key={value}
              label={tMenus(`diningRules.source.${value}.label`)}
              value={value}
            />
          ))}
        </RadioGroup>
        <FormHelperText>
          {tMenus(`diningRules.source.${source}.helperText`)}
        </FormHelperText>
      </FormControl>
      {source === "brand" && !diningRules.followsBrand && (
        <Alert severity="warning">
          {tMenus("diningRules.source.brand.replaceNote")}
        </Alert>
      )}
      {source === "brand" && (
        <LocalizedTextFields
          fields={(lang) => [
            {
              error: !!errors.extraDiningRules?.[lang],
              fullWidth: true,
              helperText:
                errors.extraDiningRules?.[lang]?.message ??
                tMenus("diningRules.extra.helperText"),
              label: `${tMenus("diningRules.extra.label")}${tCommon("optional")}`,
              maxRows: 8,
              minRows: 2,
              multiline: true,
              onChange: (event) =>
                setValue(
                  "extraDiningRules",
                  { ...extraDiningRules, [lang]: event.target.value },
                  { shouldDirty: true, shouldValidate: isSubmitted },
                ),
              placeholder: tMenus("diningRules.extra.placeholder"),
              value: extraDiningRules[lang] ?? "",
            },
          ]}
        />
      )}
      {source === "own" && (
        <DiningRulesFields
          description={description}
          errors={errors}
          name={name}
          onChange={(field, value) =>
            setValue(field, value, {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            })
          }
        />
      )}
      <FormLabel>{tMenus("diningRules.image")}</FormLabel>
      <UploadAvatars
        aspectRatio="16/9"
        fullWidth
        initialSrc={menu.imageUrl ?? undefined}
        shape="square"
        uploadKey={uploadKey}
      />
    </FormBox>
  );
};

export default UpdateMenuDialog;
