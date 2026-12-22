"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type CatalogModifierForm,
  useCatalogModifierFormSchema,
} from "../CatalogModifierDialog/definitions";

import CheckboxesGroup from "@/components/CheckboxesGroup";
import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { Alert } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { servingTemperatureValues } from "@/types/api";
import type { CatalogModifier } from "@/types/catalog";
import type { ServingTemperature } from "@/types/menus";

import { getErrorMessage } from "@/utils/errors";

type ServingTemperaturesForm = Pick<CatalogModifierForm, "servingTemperatures">;

const hasSameTemperatures = (
  { servingTemperatures }: CatalogModifier,
  selected: ServingTemperature[],
) =>
  servingTemperatureValues.every(
    (temperature) =>
      !!servingTemperatures?.includes(temperature) ===
      selected.includes(temperature),
  );

interface ServingTemperaturesDialogProps {
  modifiers: CatalogModifier[];
  mutate: () => void;
}

const ServingTemperaturesDialog = ({
  modifiers,
  mutate,
}: ServingTemperaturesDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const current = modifiers[0].servingTemperatures ?? [];
  const isMixed = modifiers.some(
    (modifier) => !hasSameTemperatures(modifier, current),
  );

  const servingTemperaturesFormSchema = useCatalogModifierFormSchema().pick({
    servingTemperatures: true,
  });
  const { control, handleSubmit, setValue } = useForm<ServingTemperaturesForm>({
    defaultValues: {
      servingTemperatures: isMixed ? [] : current,
    },
    resolver: zodResolver(servingTemperaturesFormSchema),
  });

  const servingTemperatures = useWatch({
    control,
    name: "servingTemperatures",
  });

  const onSubmitHandler = async ({
    servingTemperatures,
  }: ServingTemperaturesForm) => {
    setDialog({ confirmLoading: true });

    try {
      for (const { id } of modifiers)
        await apiClient.PATCH("/api/catalog/modifiers/{catalogModifierId}", {
          params: { path: { catalogModifierId: id } },
          body: {
            servingTemperatures: servingTemperatures.length
              ? servingTemperatures
              : null,
          },
        });

      enqueueSnackbar(
        tCatalog("modifiers.actions.updateServingTemperatures.success"),
        { variant: "success" },
      );

      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }

    mutate();
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="serving-temperatures-form" onSubmit={onSubmit}>
      {isMixed && (
        <Alert severity="warning">
          {tCatalog("modifiers.actions.updateServingTemperatures.mixed")}
        </Alert>
      )}
      <CheckboxesGroup
        fullWidth
        helperText={tCatalog(
          "modifiers.actions.updateServingTemperatures.helperText",
          { count: modifiers.length },
        )}
        label={`${tMenus("items.servingTemperatures.label")} ${tCommon("optional")}`}
        onChange={(_event, value) =>
          setValue("servingTemperatures", value as ServingTemperature[])
        }
        options={servingTemperatureValues.map((value) => ({
          children: null,
          label: tMenus(`items.servingTemperatures.options.${value}`),
          value,
        }))}
        value={servingTemperatures}
      />
    </FormBox>
  );
};

export default ServingTemperaturesDialog;
