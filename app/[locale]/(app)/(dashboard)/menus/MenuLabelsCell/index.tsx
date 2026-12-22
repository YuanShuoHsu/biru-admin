"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import { Chip, Stack, styled } from "@mui/material";

import type { StoreCatalogItem } from "@/types/catalog";

const ANIMALS = ["pork", "beef"] as const;

const ChipsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
  height: "100%",
}));

interface MenuLabelsCellProps {
  item: StoreCatalogItem;
}

const MenuLabelsCell = ({
  item: { listing, suitableForDiet },
}: MenuLabelsCellProps) => {
  const format = useFormatter();

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const regionNames = useMemo(
    () => new Intl.DisplayNames([locale], { type: "region" }),
    [locale],
  );

  const labels = listing?.labels;

  if (!labels) return null;

  if (!labels.derivable)
    return (
      <ChipsStack direction="row">
        <Chip
          color="warning"
          label={tMenus("items.labels.underivable")}
          size="small"
          variant="outlined"
        />
      </ChipsStack>
    );

  const {
    allergens,
    animalOrigins,
    complete,
    geneticallyModified,
    vegetarianCategory,
  } = labels;

  const mismatchedDiets = (complete ? (suitableForDiet ?? []) : []).filter(
    (diet) =>
      (diet === "VegetarianDiet" && !vegetarianCategory) ||
      // 植物五辛素可能含奶蛋，推算結果分不出是否為純素，所以不提醒
      (diet === "VeganDiet" &&
        vegetarianCategory !== "Vegan" &&
        vegetarianCategory !== "FivePungent"),
  );

  return (
    <ChipsStack direction="row">
      {!complete && (
        <Chip
          color="warning"
          label={tMenus("items.labels.incomplete")}
          size="small"
          variant="outlined"
        />
      )}
      {mismatchedDiets.map((diet) => (
        <Chip
          color="error"
          key={diet}
          label={tMenus("items.labels.dietMismatch", {
            diet: tOrder(`menuItem.diet.${diet}`),
          })}
          size="small"
          variant="outlined"
        />
      ))}
      {ANIMALS.map((animal) => {
        const origins = animalOrigins[animal];

        return (
          !!origins?.length && (
            <Chip
              key={animal}
              label={`${tMenus(`items.labels.origins.${animal}`)}${tCommon("colon")}${format.list(
                origins.map((code) => regionNames.of(code) ?? code),
                "enumeration",
              )}`}
              size="small"
              variant="outlined"
            />
          )
        );
      })}
      {geneticallyModified && (
        <Chip
          label={tMenus("items.labels.geneticallyModified")}
          size="small"
          variant="outlined"
        />
      )}
      {!!allergens.length && (
        <Chip
          label={`${tInventory("ingredients.allergens.label")}${tCommon("colon")}${format.list(
            allergens.map((allergen) =>
              tInventory(`ingredients.allergens.options.${allergen}`),
            ),
            "enumeration",
          )}`}
          size="small"
          variant="outlined"
        />
      )}
      {complete && (
        <Chip
          color={vegetarianCategory ? "success" : "default"}
          label={tMenus(
            `items.labels.vegetarianCategory.${vegetarianCategory ?? "None"}`,
          )}
          size="small"
          variant="outlined"
        />
      )}
    </ChipsStack>
  );
};

export default MenuLabelsCell;
