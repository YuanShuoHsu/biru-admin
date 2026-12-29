"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type UpdateDiningRulesForm,
  useUpdateDiningRulesFormSchema,
} from "./definitions";

import DiningRulesFields from "@/components/DiningRulesFields";
import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { useRouter } from "@/i18n/navigation";

import { apiClient } from "@/lib/api-client";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { DiningRules } from "@/types/menus";

import { getErrorMessage } from "@/utils/errors";
import { toLocalizedFormValue } from "@/utils/locale";

export const UPDATE_DINING_RULES_FORM_ID = "update-dining-rules-form";

interface UpdateDiningRulesDialogProps {
  diningRules: DiningRules;
}

const UpdateDiningRulesDialog = ({
  diningRules,
}: UpdateDiningRulesDialogProps) => {
  const router = useRouter();

  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tMenus = useTranslations("menus");

  const updateDiningRulesFormSchema = useUpdateDiningRulesFormSchema();
  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<UpdateDiningRulesForm>({
    defaultValues: {
      description: toLocalizedFormValue(diningRules.description),
      name: toLocalizedFormValue(diningRules.name),
    },
    resolver: zodResolver(updateDiningRulesFormSchema),
  });

  const [description, name] = useWatch({
    control,
    name: ["description", "name"],
  });

  const onSubmitHandler = async (body: UpdateDiningRulesForm) => {
    try {
      setDialog({ confirmLoading: true });

      await apiClient.PATCH("/api/dining-rules", { body });

      enqueueSnackbar(tMenus("diningRules.brand.success"), {
        variant: "success",
      });

      closeDialog();
      router.refresh();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={UPDATE_DINING_RULES_FORM_ID} onSubmit={onSubmit}>
      <DiningRulesFields
        description={description}
        errors={errors}
        name={name}
        onChange={(field, value) =>
          setValue(field, value, { shouldValidate: isSubmitted })
        }
      />
    </FormBox>
  );
};

export default UpdateDiningRulesDialog;
