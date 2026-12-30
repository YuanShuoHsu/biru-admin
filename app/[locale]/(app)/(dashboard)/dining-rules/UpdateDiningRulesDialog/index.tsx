"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import DiningRulesFields from "@/components/DiningRulesFields";
import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { useRouter } from "@/i18n/navigation";

import { apiClient } from "@/lib/api-client";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { DiningRules } from "@/types/menus";

import {
  type DiningRulesFieldsForm,
  toDiningRulesDescription,
  toDiningRulesFields,
  useDiningRulesFieldsSchema,
} from "@/utils/diningRules";
import { getErrorMessage } from "@/utils/errors";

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

  const diningRulesFieldsSchema = useDiningRulesFieldsSchema();
  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<DiningRulesFieldsForm>({
    defaultValues: toDiningRulesFields(diningRules),
    resolver: zodResolver(diningRulesFieldsSchema),
  });

  const [details, highlights, name, tags] = useWatch({
    control,
    name: ["details", "highlights", "name", "tags"],
  });

  const onSubmitHandler = async ({
    name,
    ...fields
  }: DiningRulesFieldsForm) => {
    try {
      setDialog({ confirmLoading: true });

      await apiClient.PATCH("/api/dining-rules", {
        body: { description: toDiningRulesDescription(fields), name },
      });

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
        errors={errors}
        onChange={(field, value) =>
          setValue(field, value, { shouldValidate: isSubmitted })
        }
        values={{ details, highlights, name, tags }}
      />
    </FormBox>
  );
};

export default UpdateDiningRulesDialog;
