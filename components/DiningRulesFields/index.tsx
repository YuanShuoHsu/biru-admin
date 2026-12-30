"use client";

import { useTranslations } from "next-intl";
import type { FieldError } from "react-hook-form";

import DiningRulesPreview from "./DiningRulesPreview";

import LocalizedTextFields from "@/components/LocalizedTextFields";

import type { LocalizedText } from "@/types/locale";

import {
  composeDiningRules,
  type DiningRulesFieldsForm,
} from "@/utils/diningRules";

type DiningRulesField = keyof DiningRulesFieldsForm;

interface DiningRulesFieldsProps {
  errors: Partial<
    Record<DiningRulesField, Partial<Record<string, FieldError>>>
  >;
  onChange: (field: DiningRulesField, value: LocalizedText) => void;
  values: DiningRulesFieldsForm;
}

const DiningRulesFields = ({
  errors,
  onChange,
  values,
}: DiningRulesFieldsProps) => {
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  return (
    <LocalizedTextFields
      fields={(lang) => {
        const getFieldProps = (field: DiningRulesField) => ({
          error: !!errors[field]?.[lang],
          fullWidth: true,
          onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
            onChange(field, { ...values[field], [lang]: event.target.value }),
          placeholder: tMenus(`diningRules.${field}.placeholder`),
          value: values[field][lang] ?? "",
        });

        return [
          {
            ...getFieldProps("name"),
            helperText: errors.name?.[lang]?.message,
            label: tMenus("diningRules.name.label"),
            required: true,
          },
          {
            ...getFieldProps("tags"),
            helperText:
              errors.tags?.[lang]?.message ??
              tMenus("diningRules.tags.helperText"),
            label: `${tMenus("diningRules.tags.label")}${tCommon("optional")}`,
          },
          {
            ...getFieldProps("highlights"),
            helperText:
              errors.highlights?.[lang]?.message ??
              tMenus("diningRules.highlights.helperText"),
            label: tMenus("diningRules.highlights.label"),
            maxRows: 8,
            minRows: 3,
            multiline: true,
          },
          {
            ...getFieldProps("details"),
            helperText:
              errors.details?.[lang]?.message ??
              tMenus("diningRules.details.helperText"),
            label: `${tMenus("diningRules.details.label")}${tCommon("optional")}`,
            maxRows: 16,
            minRows: 4,
            multiline: true,
          },
        ];
      }}
      footer={(lang) => (
        <DiningRulesPreview
          description={composeDiningRules(values, lang)}
          name={values.name[lang] ?? ""}
        />
      )}
    />
  );
};

export default DiningRulesFields;
