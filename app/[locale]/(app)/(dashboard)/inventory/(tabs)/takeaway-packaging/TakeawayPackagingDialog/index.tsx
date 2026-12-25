"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { Controller, useForm } from "react-hook-form";

import RecipeField, { type RecipeOption } from "./RecipeField";

import FormBox from "@/components/FormBox";

import { useTakeawayPackagingLabel } from "@/hooks/useTakeawayPackagingLabel";

import { apiClient } from "@/lib/api-client";

import { DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { TakeawayPackaging } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";

interface TakeawayPackagingForm {
  recipes: { value: RecipeOption | null }[];
}

interface TakeawayPackagingDialogProps {
  mutate: () => void;
  organizationSlug: string;
  rows: TakeawayPackaging[];
}

const TakeawayPackagingDialog = ({
  mutate,
  organizationSlug,
  rows,
}: TakeawayPackagingDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tInventory = useTranslations("inventory");

  const getLabel = useTakeawayPackagingLabel();

  const { control, handleSubmit } = useForm<TakeawayPackagingForm>({
    defaultValues: {
      recipes: rows.map(({ recipeId, recipeName }) => ({
        value: recipeId ? { id: recipeId, name: recipeName ?? {} } : null,
      })),
    },
  });

  const onSubmitHandler = async ({ recipes }: TakeawayPackagingForm) => {
    try {
      setDialog({ confirmLoading: true });

      await apiClient.PUT(
        "/api/organizations/{organizationSlug}/takeaway-packaging",
        {
          params: { path: { organizationSlug } },
          body: {
            items: rows.flatMap(
              ({ cupSeal, cupSize, servingTemperature }, index) => {
                const recipe = recipes[index].value;

                return recipe
                  ? [
                      {
                        cupSeal,
                        cupSize,
                        recipeId: recipe.id,
                        servingTemperature,
                      },
                    ]
                  : [];
              },
            ),
          },
        },
      );

      enqueueSnackbar(tInventory("takeawayPackaging.actions.update.success"), {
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
    <FormBox id="takeaway-packaging-form" onSubmit={onSubmit}>
      <DialogContentText>
        {tInventory("takeawayPackaging.helperText")}
      </DialogContentText>
      {rows.map((row, index) => {
        const label = getLabel(row);

        return (
          <Controller
            control={control}
            key={label}
            name={`recipes.${index}.value`}
            render={({ field: { onChange, value } }) => (
              <RecipeField
                label={label}
                onChange={onChange}
                organizationSlug={organizationSlug}
                value={value}
              />
            )}
          />
        );
      })}
    </FormBox>
  );
};

export default TakeawayPackagingDialog;
