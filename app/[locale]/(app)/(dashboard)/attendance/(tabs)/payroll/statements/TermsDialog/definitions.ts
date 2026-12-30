import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  payrollEmploymentInsuranceExemptionValues,
  payrollHealthInsuranceExemptionValues,
  payrollHealthSupplementExemptionValues,
  payrollLaborInsuranceExemptionValues,
  payrollMonthlyProrationValues,
  payrollSalaryTypeValues,
  payrollTaxMethodValues,
} from "@/types/api";

import { MONEY_FRACTION_DIGITS, MONEY_MAX } from "@/constants/attendance";

import { isMoney } from "@/utils/attendance";

export const COMMON_AMOUNT_FIELDS = [
  "salary",
  "allowance",
  "attendanceBonus",
  "mealAllowance",
] as const;

export const AMOUNT_FIELDS = [
  ...COMMON_AMOUNT_FIELDS,
  "otherDeduction",
] as const;

export const UNCOMMON_FIELDS = [
  "monthlyProration",
  "otherDeduction",
  "laborInsuranceExemption",
  "employmentInsuranceExemption",
  "healthInsuranceExemption",
  "voluntaryHealthInsurance",
  "healthSupplementExemption",
  "employerPercent",
  "sourceNote",
] as const;

export const DECLARED_INSURANCE_FIELDS = [
  "laborBasis",
  "occupationalBasis",
  "healthBasis",
  "pensionBasis",
] as const;

export const VOLUNTARY_PERCENT_FIELD = {
  max: 6,
  min: 0,
  name: "voluntaryPercent",
} as const;

export const EMPLOYER_PERCENT_FIELD = {
  max: 100,
  min: 6,
  name: "employerPercent",
} as const;

export const useTermsFormSchema = () => {
  const tValidation = useTranslations("validation");

  const number = (min: number, max?: number) => {
    const schema = z
      .number()
      .min(min, { error: tValidation("number.min", { min }) });

    return max === undefined
      ? schema
      : schema.max(max, { error: tValidation("number.max", { max }) });
  };

  const money = () =>
    number(0, MONEY_MAX).refine(isMoney, {
      error: tValidation("number.maxFractionDigits", {
        digits: MONEY_FRACTION_DIGITS,
      }),
    });

  return z.object({
    allowance: money(),
    attendanceBonus: money(),
    effectiveFrom: z
      .string()
      .min(1, { error: tValidation("effectiveFrom.required") }),
    employeeId: z
      .string()
      .min(1, { error: tValidation("employee.notSelected") }),
    employerPercent: number(6, 100).int({
      error: tValidation("number.integer"),
    }),
    employmentInsuranceExemption: z
      .enum(payrollEmploymentInsuranceExemptionValues)
      .nullable(),
    healthDependents: number(0, 20).int({
      error: tValidation("number.integer"),
    }),
    healthInsuranceExemption: z
      .enum(payrollHealthInsuranceExemptionValues)
      .nullable(),
    healthSupplementExemption: z
      .enum(payrollHealthSupplementExemptionValues)
      .nullable(),
    laborInsuranceExemption: z
      .enum(payrollLaborInsuranceExemptionValues)
      .nullable(),
    mealAllowance: money(),
    monthlyProration: z.enum(payrollMonthlyProrationValues),
    otherDeduction: money(),
    salary: money(),
    salaryType: z.enum(payrollSalaryTypeValues),
    sourceNote: z.string().trim(),
    taxMethod: z.enum(payrollTaxMethodValues),
    voluntaryHealthInsurance: z.boolean(),
    voluntaryPercent: number(0, 6).int({
      error: tValidation("number.integer"),
    }),
    withholdingDependents: number(0, 99).int({
      error: tValidation("number.integer"),
    }),
  });
};

export type TermsForm = z.infer<ReturnType<typeof useTermsFormSchema>>;
