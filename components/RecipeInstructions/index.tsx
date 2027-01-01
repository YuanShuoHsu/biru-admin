"use client";

import { useLocale, useTranslations } from "next-intl";
import useSWR from "swr";

import DetailsCard from "@/components/DetailsCard";
import RecipeInstructionsDialog from "@/components/RecipeInstructionsDialog";

import { Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Recipe } from "@/types/inventory";

import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const StyledOl = styled("ol")(({ theme }) => ({
  margin: 0,
  paddingLeft: theme.spacing(3),
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
  listStyle: "decimal",
  overflowWrap: "anywhere",
  whiteSpace: "pre-line",
}));

interface RecipeInstructionsProps {
  canWrite: boolean;
  recipe: Recipe;
}

const RecipeInstructions = ({
  canWrite,
  recipe: initialRecipe,
}: RecipeInstructionsProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const { data: recipe, mutate } = useSWR(
    `/api/recipes/${initialRecipe.id}`,
    (url: string) => fetcher<Recipe>(url),
    { fallbackData: initialRecipe },
  );

  const instructions = recipe.recipeInstructions ?? [];

  const handleUpdateInstructions = () =>
    setDialog({
      content: <RecipeInstructionsDialog mutate={mutate} recipe={recipe} />,
      formId: "recipe-instructions-form",
      open: true,
      title: tCommon("titleWithTarget", {
        target: localize(recipe.name, locale),
        title: tInventory(
          "recipes.instructions.actions.updateInstructions.title",
        ),
      }),
    });

  return (
    <>
      <Typography variant="h6">
        {tInventory("recipes.instructions.label")}
      </Typography>
      <DetailsCard
        action={
          canWrite
            ? {
                label: tInventory(
                  "recipes.instructions.actions.updateInstructions.title",
                ),
                onClick: handleUpdateInstructions,
              }
            : undefined
        }
        empty={
          instructions.length
            ? undefined
            : tInventory("recipes.instructions.empty")
        }
      >
        {instructions.length > 0 && (
          <StyledOl>
            {instructions.map((instruction, index) => (
              <Typography component="li" key={index} variant="body1">
                {localize(instruction, locale)}
              </Typography>
            ))}
          </StyledOl>
        )}
      </DetailsCard>
    </>
  );
};

export default RecipeInstructions;
