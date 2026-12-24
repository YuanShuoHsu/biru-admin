"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type DiningTableForm, useDiningTableFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { DINE_IN_MAX_TABLE_COUNT } from "@/constants/dineIn";
import { MAX_TABLE_SEATS } from "@/constants/diningTables";

import { useTablesLabel } from "@/hooks/useTablesLabel";

import { zodResolver } from "@hookform/resolvers/zod";

import { DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CreateDiningTablesDto,
  DiningTable,
  UpdateDiningTablesDto,
} from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const DINING_TABLE_FORM_ID = "dining-table-form";

interface DiningTableDialogProps {
  diningTablesUrl: string;
  nextTableNumber?: number;
  onSaved: () => void;
  tables?: DiningTable[];
}

const DiningTableDialog = ({
  diningTablesUrl,
  nextTableNumber = 1,
  onSaved,
  tables,
}: DiningTableDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tablesLabel = useTablesLabel();

  const tDiningTables = useTranslations("organizations.diningTables");

  const diningTableFormSchema = useDiningTableFormSchema();

  const [first] = tables ?? [];
  const tableNumber = String(
    Math.min(first?.tableNumber ?? nextTableNumber, DINE_IN_MAX_TABLE_COUNT),
  );

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<DiningTableForm>({
    defaultValues: {
      firstTable: tableNumber,
      lastTable: tableNumber,
      maxPartySize: String(first?.maxPartySize ?? 4),
      minPartySize: String(first?.minPartySize ?? 1),
    },
    resolver: zodResolver(diningTableFormSchema),
  });

  const values = useWatch({ control });

  const onSubmitHandler = async ({
    firstTable,
    lastTable,
    maxPartySize,
    minPartySize,
  }: DiningTableForm) => {
    const partySize = {
      maxPartySize: Number(maxPartySize),
      minPartySize: Number(minPartySize),
    };
    const tableNumbers = Array.from(
      { length: Number(lastTable) - Number(firstTable) + 1 },
      (_, index) => Number(firstTable) + index,
    );

    try {
      setDialog({ confirmLoading: true });

      await fetcher(diningTablesUrl, {
        body: JSON.stringify(
          tables
            ? ({
                ...partySize,
                ids: tables.map(({ id }) => id),
              } satisfies UpdateDiningTablesDto)
            : ({
                ...partySize,
                tableNumbers,
              } satisfies CreateDiningTablesDto),
        ),
        headers: { "Content-Type": "application/json" },
        method: tables ? "PATCH" : "POST",
      });

      enqueueSnackbar(
        tables
          ? tDiningTables("actions.update.success", {
              tables: tablesLabel(tables.map(({ tableNumber }) => tableNumber)),
            })
          : tDiningTables("actions.create.success", {
              count: tableNumbers.length,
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

  const spinnerProps = (field: keyof DiningTableForm, max: number) => ({
    error: !!errors[field],
    fullWidth: true,
    max,
    min: 1,
    onValueChange: (value: number | null) =>
      setValue(field, value != null ? String(value) : "", {
        shouldValidate: isSubmitted,
      }),
    value: values[field] ? Number(values[field]) : null,
  });

  return (
    <FormBox id={DINING_TABLE_FORM_ID} onSubmit={onSubmit}>
      {tables ? (
        <DialogContentText>
          {tDiningTables("actions.update.hint")}
        </DialogContentText>
      ) : (
        <>
          <NumberSpinner
            {...spinnerProps("firstTable", DINE_IN_MAX_TABLE_COUNT)}
            helperText={errors.firstTable?.message}
            label={tDiningTables("firstTable")}
          />
          <NumberSpinner
            {...spinnerProps("lastTable", DINE_IN_MAX_TABLE_COUNT)}
            helperText={
              errors.lastTable?.message ?? tDiningTables("lastTable.helperText")
            }
            label={tDiningTables("lastTable.label")}
          />
        </>
      )}
      <NumberSpinner
        {...spinnerProps("minPartySize", MAX_TABLE_SEATS)}
        helperText={
          errors.minPartySize?.message ??
          tDiningTables("minPartySize.helperText")
        }
        label={tDiningTables("minPartySize.label")}
      />
      <NumberSpinner
        {...spinnerProps("maxPartySize", MAX_TABLE_SEATS)}
        helperText={
          errors.maxPartySize?.message ??
          tDiningTables("maxPartySize.helperText")
        }
        label={tDiningTables("maxPartySize.label")}
      />
    </FormBox>
  );
};

export default DiningTableDialog;
