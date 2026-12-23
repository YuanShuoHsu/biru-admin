"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";

import { type ComboGroupForm, useComboGroupFormSchema } from "./definitions";

import CatalogTargetPicker from "@/components/CatalogTargetPicker";
import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import NumberSpinner from "@/components/NumberSpinner";

import { MAX_ORDER_ITEM_OPTIONS } from "@/constants/menus";

import { zodResolver } from "@hookform/resolvers/zod";

import { useCatalogItemOptions } from "@/hooks/useCatalogItemOptions";

import { apiClient } from "@/lib/api-client";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { CatalogItemComboGroup } from "@/types/catalog";

import { getErrorMessage } from "@/utils/errors";
import { localize } from "@/utils/locale";

const MAX_PRICE = 99999999.99;

interface ComboGroupDialogProps {
  catalogItemId: string;
  group?: CatalogItemComboGroup;
  mutate: () => void;
}

const ComboGroupDialog = ({
  catalogItemId,
  group,
  mutate,
}: ComboGroupDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const { items } = useCatalogItemOptions();
  const ownerOrganizationId =
    items.find(({ id }) => id === catalogItemId)?.ownerOrganizationId ?? null;

  const comboGroupFormSchema = useComboGroupFormSchema();
  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    setValue,
  } = useForm<ComboGroupForm>({
    defaultValues: {
      choices:
        group?.choices.map(
          ({ catalogItemId, catalogSectionId, priceAdjustment }) => ({
            catalogItemId,
            catalogSectionId,
            priceAdjustment: priceAdjustment ?? "",
          }),
        ) ?? [],
      displayName: group?.displayName ?? {},
      includedPrice: group?.includedPrice ?? "",
      maxSelectionCount: String(group?.maxSelectionCount ?? 1),
      minSelectionCount: String(group?.minSelectionCount ?? 1),
    },
    resolver: zodResolver(comboGroupFormSchema),
  });

  const displayNameValue = useWatch({ control, name: "displayName" });
  const minSelectionCount = useWatch({ control, name: "minSelectionCount" });
  const maxSelectionCount = useWatch({ control, name: "maxSelectionCount" });
  const includedPrice = useWatch({ control, name: "includedPrice" });
  const choices = useWatch({ control, name: "choices" });

  const setChoices = (value: ComboGroupForm["choices"]) =>
    setValue("choices", value, { shouldDirty: true });

  const onSubmitHandler = async ({
    choices,
    displayName,
    includedPrice,
    maxSelectionCount,
    minSelectionCount,
  }: ComboGroupForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        choices: choices.map(
          ({ catalogItemId, catalogSectionId, priceAdjustment }) => ({
            ...(catalogItemId
              ? { catalogItemId }
              : { catalogSectionId: catalogSectionId ?? undefined }),
            priceAdjustment: priceAdjustment || null,
          }),
        ),
        displayName,
        includedPrice: includedPrice || null,
        maxSelectionCount: Number(maxSelectionCount),
        minSelectionCount: Number(minSelectionCount),
      };

      if (group) {
        const changes = {
          ...(dirtyFields.choices && { choices: body.choices }),
          ...(dirtyFields.displayName && { displayName: body.displayName }),
          ...(dirtyFields.includedPrice && {
            includedPrice: body.includedPrice,
          }),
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
          "/api/catalog/combo-groups/{catalogItemComboGroupId}",
          {
            params: { path: { catalogItemComboGroupId: group.id } },
            body: changes as typeof body,
          },
        );
      } else {
        await apiClient.POST(
          "/api/catalog/items/{catalogItemId}/combo-groups",
          { params: { path: { catalogItemId } }, body },
        );
      }

      enqueueSnackbar(
        tCatalog(
          group
            ? "comboGroups.actions.updateGroup.success"
            : "comboGroups.actions.createGroup.success",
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
    <FormBox id="catalog-item-combo-group-form" onSubmit={onSubmit}>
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
                { ...displayNameValue, [lang]: event.target.value },
                { shouldDirty: true },
              ),
            placeholder: tMenus("modifierGroups.displayName.placeholder"),
            required: true,
            value: displayNameValue?.[lang] || "",
          },
        ]}
      />
      <NumberSpinner
        error={!!errors.minSelectionCount}
        fullWidth
        helperText={
          errors.minSelectionCount?.message ||
          tCatalog("comboGroups.minSelectionCount.helperText", {
            max: MAX_ORDER_ITEM_OPTIONS,
          })
        }
        label={tMenus("modifierGroups.minSelectionCount.label")}
        max={MAX_ORDER_ITEM_OPTIONS}
        min={0}
        onValueChange={(value) =>
          setValue("minSelectionCount", value != null ? String(value) : "", {
            shouldDirty: true,
          })
        }
        required
        value={minSelectionCount !== "" ? Number(minSelectionCount) : null}
      />
      <NumberSpinner
        error={!!errors.maxSelectionCount}
        fullWidth
        helperText={errors.maxSelectionCount?.message}
        label={tMenus("modifierGroups.maxSelectionCount.label")}
        max={MAX_ORDER_ITEM_OPTIONS}
        min={Math.max(1, Number(minSelectionCount))}
        onValueChange={(value) =>
          setValue("maxSelectionCount", value != null ? String(value) : "", {
            shouldDirty: true,
          })
        }
        required
        value={maxSelectionCount !== "" ? Number(maxSelectionCount) : null}
      />
      <NumericFormat
        allowNegative={false}
        customInput={TextField}
        decimalScale={2}
        error={!!errors.includedPrice}
        fullWidth
        helperText={
          errors.includedPrice?.message ||
          tCatalog("comboGroups.includedPrice.helperText")
        }
        isAllowed={({ floatValue }) =>
          floatValue === undefined || floatValue <= MAX_PRICE
        }
        label={`${tCatalog("comboGroups.includedPrice.label")} ${tCommon("optional")}`}
        name="includedPrice"
        onValueChange={({ value }) =>
          setValue("includedPrice", value, { shouldDirty: true })
        }
        placeholder={tCatalog("comboGroups.includedPrice.placeholder")}
        thousandSeparator=","
        value={includedPrice}
        valueIsNumericString
      />
      <CatalogTargetPicker
        error={errors.choices?.message}
        excludedItemId={catalogItemId}
        helperText={tCatalog("comboGroups.choices.helperText")}
        label={tCatalog("comboGroups.choices.label")}
        onAdd={(target) =>
          setChoices([...choices, { ...target, priceAdjustment: "" }])
        }
        onChange={setChoices}
        ownerOrganizationId={ownerOrganizationId}
        placeholder={tCatalog("comboGroups.choices.placeholder")}
        renderContent={({ priceAdjustment }, index) => (
          <NumericFormat
            allowNegative={false}
            customInput={TextField}
            decimalScale={2}
            fullWidth
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= MAX_PRICE
            }
            label={`${tCatalog("comboGroups.choices.priceAdjustment.label")} ${tCommon("optional")}`}
            margin="dense"
            name={`choices.${index}.priceAdjustment`}
            onValueChange={({ value }) =>
              setChoices(
                choices.map((choice, i) =>
                  i === index ? { ...choice, priceAdjustment: value } : choice,
                ),
              )
            }
            placeholder={tCatalog(
              "comboGroups.choices.priceAdjustment.placeholder",
            )}
            size="small"
            thousandSeparator=","
            value={priceAdjustment}
            valueIsNumericString
          />
        )}
        value={choices}
      />
    </FormBox>
  );
};

export default ComboGroupDialog;
