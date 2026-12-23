"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";

import { useRecipeFormSchema, type RecipeForm } from "./definitions";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import NumberSpinner from "@/components/NumberSpinner";

import { zodResolver } from "@hookform/resolvers/zod";

import { SHELF_LIFE_DAYS_MAX, unitCodeOptionsOf } from "@/constants/inventory";

import { MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Recipe } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface RecipeDialogProps {
  mutate: () => void;
  organizationSlug?: string;
  recipe: Recipe | null;
}

const RecipeDialog = ({
  mutate,
  organizationSlug,
  recipe,
}: RecipeDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const unbound = !recipe?.menuItemId;
  const unitCodes = unitCodeOptionsOf(recipe?.recipeYieldUnitCode);

  const recipeFormSchema = useRecipeFormSchema(unbound);
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<RecipeForm>({
    defaultValues: {
      name: recipe?.name || {},
      recipeYield: String(recipe?.recipeYield ?? 1),
      recipeYieldQuantity: recipe?.recipeYieldQuantity || "",
      recipeYieldUnitCode: recipe?.recipeYieldUnitCode || "",
      shelfLifeDays: String(recipe?.shelfLifeDays ?? ""),
    },
    resolver: zodResolver(recipeFormSchema),
  });

  const name = useWatch({ control, name: "name" });
  const recipeYield = useWatch({ control, name: "recipeYield" });
  const recipeYieldQuantity = useWatch({
    control,
    name: "recipeYieldQuantity",
  });
  const recipeYieldUnitCode = useWatch({
    control,
    name: "recipeYieldUnitCode",
  });
  const shelfLifeDays = useWatch({ control, name: "shelfLifeDays" });

  const action = !recipe
    ? "createRecipe"
    : unbound
      ? "editRecipe"
      : "updateRecipe";

  const onSubmitHandler = async (values: RecipeForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        name: values.name,
        recipeYield: Number(values.recipeYield),
        recipeYieldQuantity: values.recipeYieldQuantity || null,
        recipeYieldUnitCode: values.recipeYieldUnitCode || null,
        shelfLifeDays: values.shelfLifeDays
          ? Number(values.shelfLifeDays)
          : null,
      };

      // 改名不帶 menuItemId 時 API 會依同名品項自動綁定；開啟後才被綁上的則不能解除
      const stillUnbound =
        recipe &&
        dirtyFields.name &&
        !(await fetcher<Recipe>(`/api/recipes/${recipe.id}`)).menuItemId;

      const changes = {
        ...(dirtyFields.name && { name: body.name }),
        ...(stillUnbound && { menuItemId: null }),
        ...(dirtyFields.recipeYield && { recipeYield: body.recipeYield }),
        ...((dirtyFields.recipeYieldQuantity ||
          dirtyFields.recipeYieldUnitCode) && {
          recipeYieldQuantity: body.recipeYieldQuantity,
          recipeYieldUnitCode: body.recipeYieldUnitCode,
        }),
        ...(dirtyFields.shelfLifeDays && { shelfLifeDays: body.shelfLifeDays }),
      };

      if (recipe && !Object.keys(changes).length) {
        closeDialog();

        return;
      }

      await fetcher<Recipe>(
        recipe
          ? `/api/recipes/${recipe.id}`
          : `/api/organizations/${organizationSlug}/recipes`,
        {
          method: recipe ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            recipe ? changes : { ...body, menuItemId: null },
          ),
        },
      );

      enqueueSnackbar(tInventory(`recipes.actions.${action}.success`), {
        variant: "success",
      });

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
    <FormBox id="recipe-form" onSubmit={onSubmit}>
      {unbound && (
        <LocalizedTextFields
          fields={(lang) => [
            {
              error: !!errors.name?.[lang],
              fullWidth: true,
              helperText: errors.name?.[lang]?.message,
              label: tInventory("recipes.name.label"),
              onChange: (event) =>
                setValue(
                  "name",
                  { ...name, [lang]: event.target.value },
                  { shouldDirty: true },
                ),
              placeholder: tInventory("recipes.name.placeholder"),
              required: true,
              value: name?.[lang] || "",
            },
          ]}
        />
      )}
      <NumberSpinner
        error={!!errors.recipeYield}
        fullWidth
        helperText={errors.recipeYield?.message}
        label={tInventory("recipes.recipeYield.label")}
        max={9999}
        min={1}
        onValueChange={(value) =>
          setValue("recipeYield", value != null ? String(value) : "", {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          })
        }
        placeholder={tInventory("recipes.recipeYield.placeholder")}
        required
        value={recipeYield ? Number(recipeYield) : null}
      />
      {unbound && (
        <>
          <NumericFormat
            allowNegative={false}
            customInput={TextField}
            decimalScale={3}
            error={!!errors.recipeYieldQuantity}
            fullWidth
            helperText={
              errors.recipeYieldQuantity?.message ||
              tInventory("recipes.recipeYieldQuantity.helperText")
            }
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= 999999999.999
            }
            label={`${tInventory("recipes.recipeYieldQuantity.label")} ${tCommon("optional")}`}
            onValueChange={({ value }) =>
              setValue("recipeYieldQuantity", value, {
                shouldDirty: true,
                shouldValidate: isSubmitted,
              })
            }
            placeholder={tInventory("recipes.recipeYieldQuantity.placeholder")}
            thousandSeparator=","
            value={recipeYieldQuantity}
            valueIsNumericString
          />
          <TextField
            error={!!errors.recipeYieldUnitCode}
            fullWidth
            helperText={errors.recipeYieldUnitCode?.message}
            label={`${tInventory("recipes.recipeYieldUnitCode.label")} ${tCommon("optional")}`}
            select
            slotProps={{
              inputLabel: { shrink: true },
              select: {
                displayEmpty: true,
                renderValue: (selected) => {
                  const value = unitCodes.find((unit) => unit === selected);

                  return value ? (
                    tInventory(`units.${value}`)
                  ) : (
                    <em>
                      {tInventory("recipes.recipeYieldUnitCode.placeholder")}
                    </em>
                  );
                },
              },
            }}
            value={recipeYieldUnitCode}
            {...register("recipeYieldUnitCode")}
          >
            <MenuItem value="">
              <em>{tInventory("recipes.recipeYieldUnitCode.placeholder")}</em>
            </MenuItem>
            {unitCodes.map((value) => (
              <MenuItem key={value} value={value}>
                {tInventory(`units.${value}`)}
              </MenuItem>
            ))}
          </TextField>
          <NumberSpinner
            clearable
            error={!!errors.shelfLifeDays}
            fullWidth
            helperText={
              errors.shelfLifeDays?.message ||
              tInventory("recipes.shelfLifeDays.helperText")
            }
            label={`${tInventory("recipes.shelfLifeDays.label")} ${tCommon("optional")}`}
            max={SHELF_LIFE_DAYS_MAX}
            min={1}
            onValueChange={(value) =>
              setValue("shelfLifeDays", value != null ? String(value) : "", {
                shouldDirty: true,
                shouldValidate: isSubmitted,
              })
            }
            placeholder={tInventory("recipes.shelfLifeDays.placeholder")}
            value={shelfLifeDays ? Number(shelfLifeDays) : null}
          />
        </>
      )}
    </FormBox>
  );
};

export default RecipeDialog;
