"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import {
  type RecipeInstructionsForm,
  useRecipeInstructionsFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";

import { zodResolver } from "@hookform/resolvers/zod";

import { Add, ArrowDownward, ArrowUpward, Delete } from "@mui/icons-material";
import { Button, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Recipe } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const StepHeaderStack = styled(Stack)({
  alignItems: "center",
});

const StepTypography = styled(Typography)({
  flex: 1,
});

const EMPTY_INSTRUCTION: RecipeInstructionsForm["instructions"][number] = {
  text: {},
};

interface RecipeInstructionsDialogProps {
  mutate: () => void;
  recipe: Recipe;
}

const RecipeInstructionsDialog = ({
  mutate,
  recipe,
}: RecipeInstructionsDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tInventory = useTranslations("inventory");

  const recipeInstructionsFormSchema = useRecipeInstructionsFormSchema();

  const {
    control,
    formState: { errors },
    handleSubmit,
    setValue,
  } = useForm<RecipeInstructionsForm>({
    defaultValues: {
      instructions: recipe.recipeInstructions?.length
        ? recipe.recipeInstructions.map((text) => ({ text }))
        : [EMPTY_INSTRUCTION],
    },
    resolver: zodResolver(recipeInstructionsFormSchema),
  });

  const { append, fields, move, remove } = useFieldArray({
    control,
    name: "instructions",
  });

  const instructions = useWatch({ control, name: "instructions" });

  const onSubmitHandler = async (values: RecipeInstructionsForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher<Recipe>(`/api/recipes/${recipe.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipeInstructions: values.instructions.map(({ text }) => text),
          // 未綁定的食譜不帶 menuItemId 時，後端會依名稱自動綁定菜單品項
          ...(!recipe.menuItemId && !recipe.modifierId && { menuItemId: null }),
        }),
      });

      enqueueSnackbar(
        tInventory("recipes.instructions.actions.updateInstructions.success"),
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
    <FormBox id="recipe-instructions-form" onSubmit={onSubmit}>
      {fields.map(({ id }, index) => (
        <Stack key={id}>
          <StepHeaderStack direction="row">
            <StepTypography variant="subtitle2">
              {tInventory("recipes.instructions.step", { number: index + 1 })}
            </StepTypography>
            <Tooltip title={tInventory("recipes.instructions.moveUp")}>
              <span>
                <IconButton
                  aria-label={tInventory("recipes.instructions.moveUp")}
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                  size="small"
                >
                  <ArrowUpward fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={tInventory("recipes.instructions.moveDown")}>
              <span>
                <IconButton
                  aria-label={tInventory("recipes.instructions.moveDown")}
                  disabled={index === fields.length - 1}
                  onClick={() => move(index, index + 1)}
                  size="small"
                >
                  <ArrowDownward fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={tInventory("recipes.instructions.remove")}>
              <IconButton
                color="error"
                onClick={() => remove(index)}
                size="small"
              >
                <Delete fontSize="small" />
              </IconButton>
            </Tooltip>
          </StepHeaderStack>
          <LocalizedTextFields
            fields={(lang) => {
              const text = instructions[index]?.text;
              const error = errors.instructions?.[index]?.text?.[lang];

              return [
                {
                  error: !!error,
                  fullWidth: true,
                  helperText: error?.message,
                  label: tInventory("recipes.instructions.label"),
                  multiline: true,
                  onChange: (event) =>
                    setValue(`instructions.${index}.text`, {
                      ...text,
                      [lang]: event.target.value,
                    }),
                  placeholder: tInventory("recipes.instructions.placeholder"),
                  required: true,
                  value: text?.[lang] || "",
                },
              ];
            }}
          />
        </Stack>
      ))}
      <Button
        onClick={() => append(EMPTY_INSTRUCTION)}
        startIcon={<Add />}
        variant="outlined"
      >
        {tInventory("recipes.instructions.add")}
      </Button>
    </FormBox>
  );
};

export default RecipeInstructionsDialog;
