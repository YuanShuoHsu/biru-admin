"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type DiningRulesSource,
  diningRulesSourceValues,
  type UpdateMenuForm,
  useUpdateMenuFormSchema,
} from "./definitions";

import DiningRulesFields from "@/components/DiningRulesFields";
import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import StyledFormControlLabel from "@/components/StyledFormControlLabel";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import {
  Alert,
  FormControl,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Menu } from "@/types/menus";

import {
  toDiningRulesDescription,
  toDiningRulesFields,
} from "@/utils/diningRules";
import { getErrorMessage } from "@/utils/errors";
import { toLocalizedFormValue } from "@/utils/locale";

interface UpdateMenuDialogProps {
  menu: Menu;
  mutate: () => void;
}

const UpdateMenuDialog = ({ menu, mutate }: UpdateMenuDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const { diningRules } = menu;

  const updateMenuFormSchema = useUpdateMenuFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<UpdateMenuForm>({
    defaultValues: {
      extraDiningRules: toLocalizedFormValue(menu.extraDiningRules),
      own: toDiningRulesFields(diningRules),
      source: diningRules.followsBrand ? "brand" : "own",
    },
    resolver: zodResolver(updateMenuFormSchema),
  });

  const [extraDiningRules, own, source] = useWatch({
    control,
    name: ["extraDiningRules", "own", "source"],
  });

  const onSubmitHandler = async ({
    extraDiningRules,
    own: { name, ...fields },
    source,
  }: UpdateMenuForm) => {
    try {
      setDialog({ confirmLoading: true });

      const changes = {
        ...(source === "brand" &&
          !diningRules.followsBrand && { description: null }),
        ...(source === "brand" &&
          dirtyFields.extraDiningRules && { extraDiningRules }),
        ...(source === "own" &&
          (dirtyFields.source || dirtyFields.own) && {
            description: toDiningRulesDescription(fields),
            name,
          }),
      };

      if (!Object.keys(changes).length) {
        closeDialog();

        return;
      }

      await apiClient.PATCH("/api/menus/{menuId}", {
        params: { path: { menuId: menu.id } },
        body: changes,
      });

      enqueueSnackbar(tMenus("diningRules.success"), { variant: "success" });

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
    <FormBox id="update-menu-form" onSubmit={onSubmit}>
      <FormControl>
        <FormLabel>{tMenus("diningRules.source.label")}</FormLabel>
        <RadioGroup
          onChange={(_event, value) =>
            setValue("source", value as DiningRulesSource, {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            })
          }
          value={source}
        >
          {diningRulesSourceValues.map((value) => (
            <StyledFormControlLabel
              checked={source === value}
              control={<Radio />}
              key={value}
              label={tMenus(`diningRules.source.${value}.label`)}
              value={value}
            />
          ))}
        </RadioGroup>
        <FormHelperText>
          {tMenus(`diningRules.source.${source}.helperText`)}
        </FormHelperText>
      </FormControl>
      {source === "brand" && !diningRules.followsBrand && (
        <Alert severity="warning">
          {tMenus("diningRules.source.brand.replaceNote")}
        </Alert>
      )}
      {source === "brand" && (
        <LocalizedTextFields
          fields={(lang) => [
            {
              error: !!errors.extraDiningRules?.[lang],
              fullWidth: true,
              helperText:
                errors.extraDiningRules?.[lang]?.message ??
                tMenus("diningRules.extra.helperText"),
              label: `${tMenus("diningRules.extra.label")}${tCommon("optional")}`,
              maxRows: 8,
              minRows: 2,
              multiline: true,
              onChange: (event) =>
                setValue(
                  "extraDiningRules",
                  { ...extraDiningRules, [lang]: event.target.value },
                  { shouldDirty: true, shouldValidate: isSubmitted },
                ),
              placeholder: tMenus("diningRules.extra.placeholder"),
              value: extraDiningRules[lang] ?? "",
            },
          ]}
        />
      )}
      {source === "own" && (
        <DiningRulesFields
          errors={errors.own ?? {}}
          onChange={(field, value) =>
            setValue(`own.${field}`, value, {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            })
          }
          values={own}
        />
      )}
    </FormBox>
  );
};

export default UpdateMenuDialog;
