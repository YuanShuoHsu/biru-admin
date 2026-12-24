"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type DiningTableCombinationForm,
  useDiningTableCombinationFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import TableNumbersField from "@/components/TableNumbersField";

import { useTablesLabel } from "@/hooks/useTablesLabel";

import { zodResolver } from "@hookform/resolvers/zod";

import { DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { CreateDiningTableCombinationDto } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const DINING_TABLE_COMBINATION_FORM_ID = "dining-table-combination-form";

interface DiningTableCombinationDialogProps {
  combinationsUrl: string;
  onSaved: () => void;
  tableNumbers: number[];
}

const DiningTableCombinationDialog = ({
  combinationsUrl,
  onSaved,
  tableNumbers: options,
}: DiningTableCombinationDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tablesLabel = useTablesLabel();

  const tDiningTables = useTranslations("organizations.diningTables");

  const diningTableCombinationFormSchema =
    useDiningTableCombinationFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<DiningTableCombinationForm>({
    defaultValues: { tableNumbers: [] },
    resolver: zodResolver(diningTableCombinationFormSchema),
  });

  const tableNumbers = useWatch({ control, name: "tableNumbers" });

  const onSubmitHandler = async (values: DiningTableCombinationForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(combinationsUrl, {
        body: JSON.stringify(values satisfies CreateDiningTableCombinationDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      enqueueSnackbar(
        tDiningTables("combinations.actions.create.success", {
          tables: tablesLabel(values.tableNumbers),
        }),
        { variant: "success" },
      );

      closeDialog();

      onSaved();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={DINING_TABLE_COMBINATION_FORM_ID} onSubmit={onSubmit}>
      <DialogContentText>
        {tDiningTables("combinations.hint")}
      </DialogContentText>
      <TableNumbersField
        error={errors.tableNumbers?.message}
        onChange={(value) =>
          setValue(
            "tableNumbers",
            value.toSorted((a, b) => a - b),
            { shouldValidate: isSubmitted },
          )
        }
        options={options}
        value={tableNumbers}
      />
    </FormBox>
  );
};

export default DiningTableCombinationDialog;
