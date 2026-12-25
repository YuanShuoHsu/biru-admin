"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type CatalogModifierGroupForm,
  useCatalogModifierGroupFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import NumberSpinner from "@/components/NumberSpinner";

import { MODIFIER_GROUP_MAX_SELECTION_COUNT } from "@/constants/menus";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { CatalogModifierGroup } from "@/types/catalog";

import { getErrorMessage } from "@/utils/errors";
import { localize, toLocalizedFormValue } from "@/utils/locale";

interface CatalogModifierGroupDialogProps {
  group?: CatalogModifierGroup;
  mutate: () => void;
}

const CatalogModifierGroupDialog = ({
  group,
  mutate,
}: CatalogModifierGroupDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const catalogModifierGroupFormSchema = useCatalogModifierGroupFormSchema();
  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    setValue,
  } = useForm<CatalogModifierGroupForm>({
    defaultValues: {
      displayName: toLocalizedFormValue(group?.displayName),
      minSelectionCount: group ? String(group.minSelectionCount) : "",
      maxSelectionCount:
        group?.maxSelectionCount == null ? "" : String(group.maxSelectionCount),
    },
    resolver: zodResolver(catalogModifierGroupFormSchema),
  });

  const displayNameValue = useWatch({ control, name: "displayName" });
  const minSelectionCount = useWatch({ control, name: "minSelectionCount" });
  const maxSelectionCount = useWatch({ control, name: "maxSelectionCount" });

  const onSubmitHandler = async ({
    displayName,
    maxSelectionCount,
    minSelectionCount,
  }: CatalogModifierGroupForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        displayName,
        maxSelectionCount: maxSelectionCount ? Number(maxSelectionCount) : null,
        minSelectionCount: minSelectionCount ? Number(minSelectionCount) : 0,
      };

      if (group) {
        const changes = {
          ...(dirtyFields.displayName && { displayName: body.displayName }),
          ...(dirtyFields.maxSelectionCount && {
            maxSelectionCount: body.maxSelectionCount,
          }),
          ...(dirtyFields.minSelectionCount && {
            minSelectionCount: body.minSelectionCount,
          }),
        };

        if (!Object.keys(changes).length) {
          closeDialog();

          return;
        }

        await apiClient.PATCH(
          "/api/catalog/modifier-groups/{catalogModifierGroupId}",
          {
            params: { path: { catalogModifierGroupId: group.id } },
            body: changes as typeof body,
          },
        );
      } else {
        await apiClient.POST("/api/catalog/modifier-groups", { body });
      }

      enqueueSnackbar(
        tCatalog(
          group
            ? "modifierGroups.actions.updateGroup.success"
            : "modifierGroups.actions.createGroup.success",
          { name: localize(displayName, locale) },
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

  return (
    <FormBox id="catalog-modifier-group-form" onSubmit={onSubmit}>
      <LocalizedTextFields
        fields={(lang) => [
          {
            error: !!errors.displayName?.[lang],
            fullWidth: true,
            helperText: errors.displayName?.[lang]?.message,
            label: tMenus("modifierGroups.displayName.label"),
            onChange: (event) =>
              setValue(
                "displayName",
                {
                  ...displayNameValue,
                  [lang]: event.target.value,
                },
                { shouldDirty: true },
              ),
            placeholder: tMenus("modifierGroups.displayName.placeholder"),
            required: true,
            value: displayNameValue?.[lang] || "",
          },
        ]}
      />
      <NumberSpinner
        clearable
        error={!!errors.minSelectionCount}
        fullWidth
        helperText={errors.minSelectionCount?.message}
        label={`${tMenus("modifierGroups.minSelectionCount.label")} ${tCommon("optional")}`}
        max={Number(maxSelectionCount) || MODIFIER_GROUP_MAX_SELECTION_COUNT}
        min={0}
        placeholder={tMenus("modifierGroups.minSelectionCount.placeholder")}
        value={minSelectionCount !== "" ? Number(minSelectionCount) : null}
        onValueChange={(value) =>
          setValue("minSelectionCount", value != null ? String(value) : "", {
            shouldDirty: true,
          })
        }
      />
      <NumberSpinner
        clearable
        error={!!errors.maxSelectionCount}
        fullWidth
        helperText={errors.maxSelectionCount?.message}
        label={`${tMenus("modifierGroups.maxSelectionCount.label")} ${tCommon("optional")}`}
        max={MODIFIER_GROUP_MAX_SELECTION_COUNT}
        min={Math.max(1, Number(minSelectionCount) || 0)}
        placeholder={tMenus("modifierGroups.maxSelectionCount.placeholder")}
        value={maxSelectionCount !== "" ? Number(maxSelectionCount) : null}
        onValueChange={(value) =>
          setValue("maxSelectionCount", value != null ? String(value) : "", {
            shouldDirty: true,
          })
        }
      />
    </FormBox>
  );
};

export default CatalogModifierGroupDialog;
