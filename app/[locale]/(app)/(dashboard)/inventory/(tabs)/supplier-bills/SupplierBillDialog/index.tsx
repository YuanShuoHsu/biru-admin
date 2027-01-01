"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";
import useSWR from "swr";

import {
  SUPPLIER_BILL_FORM_ID,
  type SupplierBillForm,
  useSupplierBillFormSchema,
} from "./definitions";

import {
  getInvoicePeriodMonths,
  MONTH_FORMAT,
  storeToday,
  toInvoicePeriod,
  toStoreDate,
} from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";
import { useServerSearchOptions } from "@/hooks/useServerSearchOptions";

import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  CircularProgress,
  FormControl,
  FormControlLabel,
  FormHelperText,
  MenuItem,
  TextField,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CreateSupplierBillDto,
  InventoryReceiptListResponse,
  Supplier,
  SupplierBill,
  SupplierBillSuggestion,
  UpdateSupplierBillDto,
} from "@/types/inventory";

import { getGridSearchParams } from "@/utils/dataGrid";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";

const UNBILLED_RECEIPTS_LIMIT = 100;

const FILING_PERIOD_COUNT = 6;

const AMOUNT_TOLERANCE = 1;

const getFilingPeriods = (invoiceDate: string, current: string) => {
  const first = toStoreDate(`${toInvoicePeriod(toStoreDate(invoiceDate))}-01`);
  const elapsed = Math.floor(storeToday().diff(first, "month") / 2);

  return [
    ...new Set([
      ...Array.from(
        { length: Math.max(elapsed, 0) + FILING_PERIOD_COUNT },
        (_, index) => first.add(index * 2, "month").format(MONTH_FORMAT),
      ),
      current,
    ]),
  ].sort();
};

interface SupplierBillDialogProps {
  currency: string;
  mutate: () => void;
  organizationSlug: string;
  supplier?: Pick<Supplier, "id" | "name">;
  supplierBill?: SupplierBill;
}

const SupplierBillDialog = ({
  currency,
  mutate,
  organizationSlug,
  supplier: initialSupplier,
  supplierBill,
}: SupplierBillDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const monthFormat = useMonthFormat();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const supplierBillFormSchema = useSupplierBillFormSchema();
  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setError,
    setValue,
  } = useForm<SupplierBillForm>({
    defaultValues: {
      dueOn: supplierBill?.dueOn ?? "",
      filingPeriod: supplierBill?.filingPeriod ?? "",
      inputTaxDeductible: supplierBill?.invoiceNumber
        ? supplierBill.inputTaxDeductible
        : null,
      invoiceDate: supplierBill?.invoiceDate ?? "",
      invoiceNumber: supplierBill?.invoiceNumber ?? "",
      note: supplierBill?.note ?? "",
      receiptIds: supplierBill?.receipts.map(({ id }) => id) ?? [],
      supplierId: supplierBill?.supplierId ?? initialSupplier?.id ?? "",
      taxAmount: supplierBill ? String(Number(supplierBill.taxAmount)) : "",
      totalAmount: supplierBill ? String(Number(supplierBill.totalAmount)) : "",
    },
    resolver: zodResolver(supplierBillFormSchema),
  });

  const [
    dueOn,
    filingPeriod,
    inputTaxDeductible,
    invoiceDate,
    invoiceNumber,
    receiptIds,
    supplierId,
    taxAmount,
    totalAmount,
  ] = useWatch({
    control,
    name: [
      "dueOn",
      "filingPeriod",
      "inputTaxDeductible",
      "invoiceDate",
      "invoiceNumber",
      "receiptIds",
      "supplierId",
      "taxAmount",
      "totalAmount",
    ],
  });

  const [selectedSupplier, setSelectedSupplier] = useState<Pick<
    Supplier,
    "id" | "name"
  > | null>(initialSupplier ?? null);
  const supplierSearch = useServerSearchOptions<Pick<Supplier, "id" | "name">>(
    supplierBill ? null : `/api/organizations/${organizationSlug}/suppliers`,
    selectedSupplier ? [selectedSupplier] : [],
  );

  const { data: unbilledReceipts, isLoading: isLoadingReceipts } = useSWR(
    supplierId &&
      `/api/organizations/${organizationSlug}/inventory/receipts?${getGridSearchParams(
        {
          pageSize: UNBILLED_RECEIPTS_LIMIT,
          sortBy: "receivedAt",
          sortDirection: "desc",
        },
      )}&${new URLSearchParams({ supplierId, unbilled: "true" })}`,
    (url: string) => fetcher<InventoryReceiptListResponse>(url),
  );

  const receiptOptions = [
    ...(supplierBill?.receipts ?? []),
    ...(unbilledReceipts?.data ?? []),
  ];

  const hasInvoiceDate =
    !!invoiceDate && !Number.isNaN(Date.parse(invoiceDate));

  const { data: suggestion } = useSWR(
    supplierId &&
      `/api/organizations/${organizationSlug}/inventory/supplier-bills/suggestion?${new URLSearchParams(
        [
          ["supplierId", supplierId],
          ...receiptIds.map((id) => ["receiptIds", id]),
          ...(hasInvoiceDate ? [["invoiceDate", invoiceDate]] : []),
        ],
      )}`,
    (url: string) => fetcher<SupplierBillSuggestion>(url),
    { keepPreviousData: true },
  );

  const isDeductible =
    inputTaxDeductible ?? suggestion?.inputTaxDeductible ?? false;

  const receiptsTotalCost = suggestion?.receiptsTotalCost;
  const difference =
    receiptsTotalCost == null || !totalAmount
      ? 0
      : Number(totalAmount) - Number(receiptsTotalCost);

  const money = (amount: number) =>
    formatMoney(amount, currency, { maximumFractionDigits: 2 });

  const receiptLabel = ({
    receivedAt,
    totalCost,
  }: (typeof receiptOptions)[number]) =>
    [
      format.dateTime(new Date(receivedAt), "short"),
      totalCost == null
        ? tInventory("receipts.totalCost.unavailable")
        : money(Number(totalCost)),
    ].join(tCommon("middleDot"));

  const setReceiptIds = (ids: string[]) =>
    setValue("receiptIds", ids, { shouldValidate: isSubmitted });

  const onSubmitHandler = async (values: SupplierBillForm) => {
    if (!values.dueOn && !suggestion?.dueOn) {
      setError("dueOn", {
        message: tInventory("supplierBills.dueOn.required"),
      });

      return;
    }

    const path = `/api/organizations/${organizationSlug}/inventory/supplier-bills`;
    const body = {
      dueOn: values.dueOn || null,
      filingPeriod: values.filingPeriod || null,
      inputTaxDeductible: !!values.invoiceNumber && isDeductible,
      invoiceDate: values.invoiceDate || null,
      invoiceNumber: values.invoiceNumber || null,
      note: values.note || null,
      receiptIds: values.receiptIds,
      taxAmount: values.taxAmount,
      totalAmount: values.totalAmount,
    } satisfies UpdateSupplierBillDto;

    try {
      setDialog({ confirmLoading: true });

      await fetcher<SupplierBill>(
        supplierBill ? `${path}/${supplierBill.id}` : path,
        {
          body: JSON.stringify(
            supplierBill
              ? ({
                  ...body,
                  expectedUpdatedAt: supplierBill.updatedAt,
                } satisfies UpdateSupplierBillDto)
              : ({
                  ...body,
                  supplierId: values.supplierId,
                } satisfies CreateSupplierBillDto),
          ),
          headers: { "Content-Type": "application/json" },
          method: supplierBill ? "PUT" : "POST",
        },
      );

      enqueueSnackbar(
        tInventory(
          `supplierBills.actions.${supplierBill ? "update" : "create"}.success`,
        ),
        { variant: "success" },
      );

      closeDialog();

      mutate();
    } catch (error) {
      if ((error as FetchError).info?.code === "supplierBillInvoiceDuplicated")
        setError("invoiceNumber", { message: getErrorMessage(error) });
      else enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={SUPPLIER_BILL_FORM_ID} onSubmit={onSubmit}>
      {supplierBill ? (
        <TextField
          disabled
          fullWidth
          label={tInventory("supplierBills.supplierName.label")}
          value={supplierBill.supplierName}
        />
      ) : (
        <Autocomplete
          {...supplierSearch}
          fullWidth
          getOptionLabel={({ name }) => name}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          onChange={(_, value) => {
            setSelectedSupplier(value);
            setValue("supplierId", value?.id ?? "", {
              shouldValidate: isSubmitted,
            });
            setReceiptIds([]);
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              error={!!errors.supplierId}
              helperText={errors.supplierId?.message}
              label={tInventory("supplierBills.supplierName.label")}
              required
              slotProps={{
                ...params.slotProps,
                input: {
                  ...params.slotProps.input,
                  endAdornment: (
                    <>
                      {supplierSearch.loading && (
                        <CircularProgress color="inherit" size={20} />
                      )}
                      {params.slotProps.input.endAdornment}
                    </>
                  ),
                },
              }}
            />
          )}
          value={selectedSupplier}
        />
      )}
      <Autocomplete
        disableCloseOnSelect
        disabled={!supplierId}
        fullWidth
        getOptionKey={({ id }) => id}
        getOptionLabel={receiptLabel}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        loading={isLoadingReceipts}
        multiple
        noOptionsText={tInventory("supplierBills.receipts.empty")}
        onChange={(_, value) => setReceiptIds(value.map(({ id }) => id))}
        options={receiptOptions}
        renderInput={(params) => (
          <TextField
            {...params}
            error={!!errors.receiptIds}
            helperText={
              errors.receiptIds?.message ??
              tInventory("supplierBills.receipts.helperText")
            }
            label={`${tInventory("supplierBills.receipts.label")} ${tCommon("optional")}`}
          />
        )}
        value={receiptOptions.filter(({ id }) => receiptIds.includes(id))}
      />
      {receiptOptions.length > receiptIds.length && (
        <Button
          onClick={() => setReceiptIds(receiptOptions.map(({ id }) => id))}
          size="small"
        >
          {tInventory("supplierBills.receipts.selectAll", {
            count: receiptOptions.length,
          })}
        </Button>
      )}
      <TextField
        error={!!errors.invoiceNumber}
        fullWidth
        helperText={
          errors.invoiceNumber?.message ??
          tInventory("supplierBills.invoiceNumber.helperText")
        }
        label={`${tInventory("supplierBills.invoiceNumber.label")} ${tCommon("optional")}`}
        slotProps={{ htmlInput: { maxLength: 11 } }}
        {...register("invoiceNumber", {
          setValueAs: (value: string) =>
            value.replaceAll(/[\s-]/g, "").toUpperCase(),
        })}
      />
      <DatePicker
        label={`${tInventory("supplierBills.invoiceDate.label")} ${tCommon("optional")}`}
        onChange={(value) => {
          setValue(
            "invoiceDate",
            !value
              ? ""
              : value.isValid()
                ? value.format("YYYY-MM-DD")
                : "Invalid Date",
            { shouldValidate: isSubmitted },
          );
          setValue("filingPeriod", "");
        }}
        slotProps={{
          field: { clearable: true },
          textField: {
            error: !!errors.invoiceDate,
            fullWidth: true,
            helperText: errors.invoiceDate?.message,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={hasInvoiceDate ? toStoreDate(invoiceDate) : null}
      />
      {hasInvoiceDate && (
        <TextField
          fullWidth
          helperText={tInventory("supplierBills.filingPeriod.helperText")}
          label={tInventory("supplierBills.filingPeriod.label")}
          onChange={(event) => setValue("filingPeriod", event.target.value)}
          select
          value={filingPeriod || toInvoicePeriod(toStoreDate(invoiceDate))}
        >
          {getFilingPeriods(
            invoiceDate,
            filingPeriod || toInvoicePeriod(toStoreDate(invoiceDate)),
          ).map((value) => (
            <MenuItem key={value} value={value}>
              {getInvoicePeriodMonths(value)
                .map((date) => date.format(monthFormat))
                .join(" – ")}
            </MenuItem>
          ))}
        </TextField>
      )}
      {invoiceNumber && (
        <FormControl>
          <FormControlLabel
            control={
              <Checkbox
                checked={isDeductible}
                onChange={(_, checked) =>
                  setValue("inputTaxDeductible", checked)
                }
              />
            }
            label={tInventory("supplierBills.inputTaxDeductible.label")}
          />
          <FormHelperText>
            {tInventory("supplierBills.inputTaxDeductible.hint")}
          </FormHelperText>
        </FormControl>
      )}
      {(
        [
          ["totalAmount", totalAmount],
          ["taxAmount", taxAmount],
        ] as const
      ).map(([field, value]) => (
        <NumericFormat
          allowNegative={false}
          customInput={TextField}
          decimalScale={2}
          error={!!errors[field]}
          fullWidth
          helperText={
            errors[field]?.message ??
            tInventory(`supplierBills.${field}.helperText`)
          }
          isAllowed={({ floatValue }) =>
            floatValue === undefined || floatValue <= 99999999.99
          }
          key={field}
          label={tInventory(`supplierBills.${field}.label`)}
          name={field}
          onValueChange={(values) =>
            setValue(field, values.value, { shouldValidate: isSubmitted })
          }
          required
          thousandSeparator=","
          value={value}
          valueIsNumericString
        />
      ))}
      {receiptsTotalCost != null &&
        (Math.abs(difference) > AMOUNT_TOLERANCE ? (
          <Alert severity="warning">
            {tInventory("supplierBills.receiptsTotalCost.differs", {
              cost: money(Number(receiptsTotalCost)),
              difference: money(Math.abs(difference)),
            })}
          </Alert>
        ) : (
          <FormHelperText>
            {tInventory("supplierBills.receiptsTotalCost.hint", {
              cost: money(Number(receiptsTotalCost)),
            })}
          </FormHelperText>
        ))}
      <DatePicker
        label={
          suggestion?.dueOn
            ? `${tInventory("supplierBills.dueOn.label")} ${tCommon("optional")}`
            : tInventory("supplierBills.dueOn.label")
        }
        onChange={(value) =>
          setValue(
            "dueOn",
            !value
              ? ""
              : value.isValid()
                ? value.format("YYYY-MM-DD")
                : "Invalid Date",
            { shouldValidate: true },
          )
        }
        slotProps={{
          field: { clearable: true },
          textField: {
            error: !!errors.dueOn,
            fullWidth: true,
            helperText:
              errors.dueOn?.message ??
              (suggestion?.dueOn
                ? tInventory("supplierBills.dueOn.suggested", {
                    date: format.dateTime(new Date(suggestion.dueOn), "date"),
                  })
                : undefined),
            required: !suggestion?.dueOn,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={
          dueOn && !Number.isNaN(Date.parse(dueOn)) ? toStoreDate(dueOn) : null
        }
      />
      <TextField
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={`${tInventory("supplierBills.note.label")} ${tCommon("optional")}`}
        {...register("note")}
      />
    </FormBox>
  );
};

export default SupplierBillDialog;
