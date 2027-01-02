import { useTranslations } from "next-intl";
import * as z from "zod";

import { reissueInvoiceDtoCarrierTypeValues } from "@/types/api";
import type { OrderInvoice, VoidInvoiceDto } from "@/types/orders";

import {
  BUSINESS_NUMBER_PATTERN,
  isValidBusinessNumber,
} from "@/utils/businessNumber";

export const REISSUE_TYPES = ["same", "personal", "company", "donate"] as const;

export const CARRIER_TYPES = [
  "none",
  ...reissueInvoiceDtoCarrierTypeValues,
] as const;

export const COMPANY_FIELDS = ["customerName", "customerAddr"] as const;

export const COMPANY_MAX_LENGTH = {
  customerAddr: 100,
  customerName: 60,
} as const;

const CARRIER_NUM_PATTERN = {
  certificate: /^[A-Z]{2}\d{14}$/,
  mobile: /^\/[A-Z0-9+\-.]{7}$/,
} as const;

export const isFinalStep = (
  reissueType: VoidInvoiceForm["reissueType"],
  { isReviewing, reissues }: { isReviewing: boolean; reissues: boolean },
) => isReviewing || !reissues || reissueType === "same";

export const useVoidInvoiceFormSchema = (step: {
  isReviewing: boolean;
  reissues: boolean;
}) => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      buyerConsented: z.boolean(),
      carrierNum: z.string().trim(),
      carrierType: z.union([z.enum(CARRIER_TYPES), z.literal("")]),
      customerAddr: z.string().trim(),
      customerIdentifier: z.string().trim(),
      customerName: z.string().trim(),
      donateCode: z.string().trim(),
      reason: z
        .string()
        .trim()
        .min(1, { error: tValidation("voidReason.required") }),
      reissueType: z.union([z.enum(REISSUE_TYPES), z.literal("")]),
    })
    .superRefine((data, ctx) => {
      const addIssue = (path: keyof typeof data, message: string) =>
        ctx.addIssue({ code: "custom", message, path: [path] });

      if (isFinalStep(data.reissueType, step) && !data.buyerConsented)
        addIssue("buyerConsented", tValidation("buyerConsented.required"));

      if (!step.reissues) return;

      switch (data.reissueType) {
        case "":
          addIssue("reissueType", tValidation("reissueType.notSelected"));
          break;
        case "personal":
          if (!data.carrierType)
            addIssue("carrierType", tValidation("carrierType.notSelected"));
          else if (
            data.carrierType !== "none" &&
            !CARRIER_NUM_PATTERN[data.carrierType].test(data.carrierNum)
          )
            addIssue(
              "carrierNum",
              tValidation(`carrierNum.${data.carrierType}.invalid`),
            );
          break;
        case "company":
          if (!data.customerIdentifier)
            addIssue(
              "customerIdentifier",
              tValidation("customerIdentifier.required"),
            );
          else if (!BUSINESS_NUMBER_PATTERN.test(data.customerIdentifier))
            addIssue(
              "customerIdentifier",
              tValidation("businessNumber.invalid"),
            );
          else if (!isValidBusinessNumber(data.customerIdentifier))
            addIssue(
              "customerIdentifier",
              tValidation("businessNumber.checksum"),
            );
          else
            for (const field of COMPANY_FIELDS)
              if (!data[field])
                addIssue(field, tValidation(`${field}.required`));
          break;
        case "donate":
          if (!data.donateCode)
            addIssue("donateCode", tValidation("donateCode.required"));
          else if (!/^\d{3,7}$/.test(data.donateCode))
            addIssue("donateCode", tValidation("donateCode.invalid"));
          break;
      }
    });
};

export type VoidInvoiceForm = z.infer<
  ReturnType<typeof useVoidInvoiceFormSchema>
>;

export const getVoidInvoiceDefaults = (
  invoice: OrderInvoice | null | undefined,
): VoidInvoiceForm => ({
  buyerConsented: false,
  carrierNum: "",
  carrierType: "",
  customerAddr: invoice?.customerAddr ?? "",
  customerIdentifier: invoice?.customerIdentifier ?? "",
  customerName: invoice?.customerName ?? "",
  donateCode: invoice?.donateCode ?? "",
  reason: "",
  reissueType: "",
});

export const toReissueInvoice = ({
  carrierNum,
  carrierType,
  customerAddr,
  customerIdentifier,
  customerName,
  donateCode,
  reissueType,
}: VoidInvoiceForm): VoidInvoiceDto["invoice"] => {
  switch (reissueType) {
    case "personal":
      return carrierType && carrierType !== "none"
        ? { carrierNum, carrierType, type: "personal" }
        : { type: "personal" };
    case "company":
      return {
        customerAddr,
        customerIdentifier,
        customerName,
        type: "company",
      };
    case "donate":
      return { donateCode, type: "donate" };
  }
};
