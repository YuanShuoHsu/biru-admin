"use client";

import { useTranslations } from "next-intl";
import type { FieldError } from "react-hook-form";

import LocalizedTextFields from "@/components/LocalizedTextFields";

import type { LocalizedText } from "@/types/locale";

type LocalizedTextErrors = Partial<Record<string, FieldError>>;

interface DiningRulesFieldsProps {
  description: LocalizedText;
  errors: { description?: LocalizedTextErrors; name?: LocalizedTextErrors };
  name: LocalizedText;
  onChange: (field: "description" | "name", value: LocalizedText) => void;
}

const DiningRulesFields = ({
  description,
  errors,
  name,
  onChange,
}: DiningRulesFieldsProps) => {
  const tMenus = useTranslations("menus");

  return (
    <LocalizedTextFields
      fields={(lang) => [
        {
          error: !!errors.name?.[lang],
          fullWidth: true,
          helperText: errors.name?.[lang]?.message,
          label: tMenus("diningRules.name.label"),
          onChange: (event) =>
            onChange("name", { ...name, [lang]: event.target.value }),
          placeholder: tMenus("diningRules.name.placeholder"),
          required: true,
          value: name[lang] ?? "",
        },
        {
          error: !!errors.description?.[lang],
          fullWidth: true,
          helperText:
            errors.description?.[lang]?.message ??
            tMenus("diningRules.description.helperText"),
          label: tMenus("diningRules.description.label"),
          maxRows: 16,
          minRows: 4,
          multiline: true,
          onChange: (event) =>
            onChange("description", {
              ...description,
              [lang]: event.target.value,
            }),
          placeholder: tMenus("diningRules.description.placeholder"),
          required: true,
          value: description[lang] ?? "",
        },
      ]}
    />
  );
};

export default DiningRulesFields;
