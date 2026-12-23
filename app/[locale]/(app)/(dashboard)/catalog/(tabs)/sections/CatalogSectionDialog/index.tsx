"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type CatalogSectionForm,
  useCatalogSectionFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import UploadAvatars from "@/components/UploadAvatars";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { apiClient } from "@/lib/api-client";

import { MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { staffBenefitValues } from "@/types/api";
import type { CatalogSection, StaffBenefit } from "@/types/catalog";

import { getErrorMessage } from "@/utils/errors";
import { uploadImage } from "@/utils/images";
import { localize, toLocalizedFormValue } from "@/utils/locale";

const IMAGE_UPLOAD_PATH = "/api/images/catalogSection";

interface CatalogSectionDialogProps {
  mutate: () => void;
  section?: CatalogSection;
  sections: CatalogSection[];
}

const CatalogSectionDialog = ({
  mutate,
  section,
  sections,
}: CatalogSectionDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");

  const uploadKey = section
    ? `update-catalog-section-image-${section.id}`
    : "create-catalog-section-image";
  const imageSrc = useUploadAvatarSrc(uploadKey, section?.imageUrl);

  const ownerOrganizationId = section?.ownerOrganizationId ?? null;
  const parentOptions = sections.filter(
    ({ id, ownerOrganizationId: owner }) =>
      id !== section?.id && (owner === null || owner === ownerOrganizationId),
  );

  const catalogSectionFormSchema = useCatalogSectionFormSchema();
  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    setValue,
  } = useForm<CatalogSectionForm>({
    defaultValues: {
      description: toLocalizedFormValue(section?.description),
      name: section?.name ?? {},
      parentCatalogSectionId: section?.parentCatalogSectionId ?? null,
      staffBenefit: section?.staffBenefit ?? null,
    },
    resolver: zodResolver(catalogSectionFormSchema),
  });

  const nameValue = useWatch({ control, name: "name" });
  const descriptionValue = useWatch({ control, name: "description" });
  const parentCatalogSectionId = useWatch({
    control,
    name: "parentCatalogSectionId",
  });
  const staffBenefit = useWatch({ control, name: "staffBenefit" });

  const onSubmitHandler = async ({
    description,
    name,
    parentCatalogSectionId,
    staffBenefit,
  }: CatalogSectionForm) => {
    try {
      setDialog({ confirmLoading: true });

      if (section) {
        const changes = {
          ...(dirtyFields.description && { description }),
          ...(dirtyFields.name && { name }),
          ...(dirtyFields.parentCatalogSectionId && { parentCatalogSectionId }),
          ...(dirtyFields.staffBenefit && { staffBenefit }),
          ...(imageSrc !== (section.imageUrl || null) && {
            image: imageSrc && (await uploadImage(IMAGE_UPLOAD_PATH, imageSrc)),
          }),
        };

        if (!Object.keys(changes).length) {
          closeDialog();

          return;
        }

        await apiClient.PATCH("/api/catalog/sections/{catalogSectionId}", {
          params: { path: { catalogSectionId: section.id } },
          body: changes,
        });
      } else {
        await apiClient.POST("/api/catalog/sections", {
          body: {
            description,
            name,
            parentCatalogSectionId,
            staffBenefit,
            ...(imageSrc && {
              image: await uploadImage(IMAGE_UPLOAD_PATH, imageSrc),
            }),
          },
        });
      }

      enqueueSnackbar(
        tCatalog(
          section
            ? "sections.actions.updateSection.success"
            : "sections.actions.createSection.success",
          { name: localize(name, locale) },
        ),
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

  const selectedParent = parentOptions.find(
    ({ id }) => id === parentCatalogSectionId,
  );

  return (
    <FormBox id="catalog-section-form" onSubmit={onSubmit}>
      <UploadAvatars
        aspectRatio="16/9"
        fullWidth
        initialSrc={section?.imageUrl}
        shape="square"
        uploadKey={uploadKey}
      />
      <TextField
        fullWidth
        label={`${tCatalog("sections.parent.label")} ${tCommon("optional")}`}
        onChange={(event) =>
          setValue("parentCatalogSectionId", event.target.value || null, {
            shouldDirty: true,
          })
        }
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: () =>
              selectedParent ? (
                localize(selectedParent.name, locale)
              ) : (
                <em>{tCatalog("sections.parent.placeholder")}</em>
              ),
          },
        }}
        value={selectedParent ? parentCatalogSectionId : ""}
      >
        <MenuItem value="">
          <em>{tCatalog("sections.parent.placeholder")}</em>
        </MenuItem>
        {parentOptions.map(({ id, name }) => (
          <MenuItem key={id} value={id}>
            {localize(name, locale)}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        fullWidth
        helperText={tCatalog("sections.staffBenefit.helperText")}
        label={`${tCatalog("sections.staffBenefit.label")} ${tCommon("optional")}`}
        onChange={(event) =>
          setValue(
            "staffBenefit",
            (event.target.value || null) as StaffBenefit | null,
            { shouldDirty: true },
          )
        }
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: () =>
              staffBenefit ? (
                tCatalog(`sections.staffBenefit.options.${staffBenefit}`)
              ) : (
                <em>{tCatalog("sections.staffBenefit.placeholder")}</em>
              ),
          },
        }}
        value={staffBenefit || ""}
      >
        <MenuItem value="">
          <em>{tCatalog("sections.staffBenefit.placeholder")}</em>
        </MenuItem>
        {staffBenefitValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tCatalog(`sections.staffBenefit.options.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      <LocalizedTextFields
        fields={(lang) => [
          {
            error: !!errors.name?.[lang],
            fullWidth: true,
            helperText: errors.name?.[lang]?.message,
            label: tCatalog("sections.name.label"),
            onChange: (event) =>
              setValue(
                "name",
                { ...nameValue, [lang]: event.target.value },
                { shouldDirty: true },
              ),
            placeholder: tCatalog("sections.name.placeholder"),
            required: true,
            value: nameValue?.[lang] || "",
          },
          {
            error: !!errors.description?.[lang],
            fullWidth: true,
            helperText: errors.description?.[lang]?.message,
            label: `${tCatalog("sections.description.label")} ${tCommon("optional")}`,
            maxRows: 4,
            multiline: true,
            onChange: (event) =>
              setValue(
                "description",
                {
                  ...descriptionValue,
                  [lang]: event.target.value,
                },
                { shouldDirty: true },
              ),
            placeholder: tCatalog("sections.description.placeholder"),
            slotProps: { htmlInput: { maxLength: 160 } },
            value: descriptionValue?.[lang] || "",
          },
        ]}
      />
    </FormBox>
  );
};

export default CatalogSectionDialog;
