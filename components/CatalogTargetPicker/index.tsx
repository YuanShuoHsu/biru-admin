"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import OrderedPickerField from "@/components/OrderedPickerField";

import { arrayMove } from "@dnd-kit/helpers";

import { useCatalogItemOptions } from "@/hooks/useCatalogItemOptions";

import { createFilterOptions, Skeleton } from "@mui/material";

import type { CatalogItem, CatalogSection } from "@/types/catalog";

import { isUsableBy } from "@/utils/catalog";
import { localize } from "@/utils/locale";

interface CatalogTarget {
  catalogItemId: string | null;
  catalogSectionId: string | null;
}

interface CatalogTargetOption {
  item: CatalogItem | null;
  section: CatalogSection;
}

const getTargetKey = ({ catalogItemId, catalogSectionId }: CatalogTarget) =>
  catalogItemId ? `item:${catalogItemId}` : `section:${catalogSectionId}`;

const toTarget = ({ item, section }: CatalogTargetOption): CatalogTarget =>
  item
    ? { catalogItemId: item.id, catalogSectionId: null }
    : { catalogItemId: null, catalogSectionId: section.id };

interface CatalogTargetPickerProps<T extends CatalogTarget> {
  error?: string;
  excludedItemId?: string;
  helperText: string;
  label: string;
  onAdd: (target: CatalogTarget) => void;
  onChange: (value: T[]) => void;
  ownerOrganizationId: string | null;
  placeholder: string;
  renderContent?: (target: T, index: number) => ReactNode;
  value: T[];
}

const CatalogTargetPicker = <T extends CatalogTarget>({
  error,
  excludedItemId,
  helperText,
  label,
  onAdd,
  onChange,
  ownerOrganizationId,
  placeholder,
  renderContent,
  value,
}: CatalogTargetPickerProps<T>) => {
  const locale = useLocale();
  const tCatalog = useTranslations("catalog");

  const { isLoading, items, sections } = useCatalogItemOptions();

  const usableItems = items.filter(isUsableBy(ownerOrganizationId));
  const options = sections
    .filter(isUsableBy(ownerOrganizationId))
    .flatMap((section): CatalogTargetOption[] => [
      { item: null, section },
      ...usableItems
        .filter(({ catalogSectionId }) => catalogSectionId === section.id)
        .map((item) => ({ item, section })),
    ]);
  const selectedKeys = new Set(value.map(getTargetKey));

  return (
    <OrderedPickerField
      entries={value.map((target, index) => {
        const key = getTargetKey(target);
        const content = renderContent?.(target, index);
        const option = options.find(
          (candidate) => getTargetKey(toTarget(candidate)) === key,
        );

        if (!option)
          return {
            content,
            key,
            primary: isLoading ? (
              <Skeleton />
            ) : (
              (target.catalogItemId ?? target.catalogSectionId)
            ),
          };

        return {
          content,
          key,
          primary: localize((option.item ?? option.section).name, locale),
          secondary: option.item
            ? localize(option.section.name, locale)
            : tCatalog("items.addOns.wholeSection"),
        };
      })}
      error={error}
      filterOptions={createFilterOptions({
        stringify: ({ item, section }) =>
          [section.name, item?.name]
            .map((name) => (name ? localize(name, locale) : ""))
            .join(" "),
      })}
      getOptionKey={(option) => getTargetKey(toTarget(option))}
      getOptionLabel={({ item }) =>
        item
          ? localize(item.name, locale)
          : tCatalog("items.addOns.wholeSection")
      }
      groupBy={({ section }) => localize(section.name, locale)}
      helperText={helperText}
      label={label}
      loading={isLoading}
      onAdd={(option) => onAdd(toTarget(option))}
      onMove={(fromIndex, toIndex) =>
        onChange(arrayMove(value, fromIndex, toIndex))
      }
      onRemove={(index) => onChange(value.filter((_target, i) => i !== index))}
      options={options.filter(
        (option) =>
          (!option.item || option.item.id !== excludedItemId) &&
          !selectedKeys.has(getTargetKey(toTarget(option))),
      )}
      placeholder={placeholder}
    />
  );
};

export default CatalogTargetPicker;
