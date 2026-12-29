import { useFormatter, useLocale, useTranslations } from "next-intl";

import { Alert } from "@mui/material";

import { untrackedReasonValues } from "@/types/api";
import type { UntrackedIngredient } from "@/types/inventory";

import { localize } from "@/utils/locale";

interface UntrackedIngredientsAlertProps {
  ingredients: UntrackedIngredient[];
}

const UntrackedIngredientsAlert = ({
  ingredients,
}: UntrackedIngredientsAlertProps) => {
  const format = useFormatter();

  const locale = useLocale();

  const tInventory = useTranslations("inventory");

  return untrackedReasonValues.map((reason) => {
    const names = ingredients
      .filter((ingredient) => ingredient.reason === reason)
      .map(({ name }) => localize(name, locale));

    return (
      names.length > 0 && (
        <Alert key={reason} severity="warning">
          {tInventory(`lotTrace.untracked.${reason}`, {
            names: format.list(names),
          })}
        </Alert>
      )
    );
  });
};

export default UntrackedIngredientsAlert;
