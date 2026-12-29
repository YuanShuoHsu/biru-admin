import { useTranslations } from "next-intl";
import * as z from "zod";

export const SUPPLIER_BILL_FORM_ID = "supplier-bill-form";

export const RECEIPTS_MAX = 200;

export const useSupplierBillFormSchema = () => {
  const tValidation = useTranslations("validation");

  const date = z
    .string()
    .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
      error: tValidation("dateTime.invalid"),
    });

  return z
    .object({
      dueOn: date,
      filingPeriod: z.string(),
      inputTaxDeductible: z.boolean().nullable(),
      invoiceDate: date,
      invoiceNumber: z
        .string()
        .refine((value) => !value || /^[A-Z]{2}\d{8}$/.test(value), {
          error: tValidation("supplierBill.invoiceNumber.invalid"),
        }),
      note: z
        .string()
        .trim()
        .max(500, { error: tValidation("inventoryNote.maxLength") }),
      receiptIds: z.array(z.string()).max(RECEIPTS_MAX, {
        error: tValidation("supplierBill.receiptIds.max", {
          max: RECEIPTS_MAX,
        }),
      }),
      supplierId: z
        .string()
        .min(1, { error: tValidation("supplierId.notSelected") }),
      taxAmount: z
        .string()
        .min(1, { error: tValidation("supplierBill.taxAmount.required") }),
      totalAmount: z.string().refine((value) => Number(value) > 0, {
        error: tValidation("supplierBill.totalAmount.required"),
      }),
    })
    .refine(
      ({ invoiceDate, invoiceNumber }) => !invoiceNumber || !!invoiceDate,
      {
        error: tValidation("supplierBill.invoiceDate.required"),
        path: ["invoiceDate"],
      },
    )
    .refine(
      ({ invoiceDate, invoiceNumber }) => !invoiceDate || !!invoiceNumber,
      {
        error: tValidation("supplierBill.invoiceNumber.required"),
        path: ["invoiceNumber"],
      },
    )
    .refine(
      ({ taxAmount, totalAmount }) =>
        !Number(totalAmount) || Number(taxAmount) <= Number(totalAmount),
      {
        error: tValidation("supplierBill.taxAmount.exceedsTotal"),
        path: ["taxAmount"],
      },
    );
};

export type SupplierBillForm = z.infer<
  ReturnType<typeof useSupplierBillFormSchema>
>;
