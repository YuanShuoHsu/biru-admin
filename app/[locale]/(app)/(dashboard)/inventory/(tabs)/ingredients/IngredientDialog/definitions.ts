import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  BASE_UNIT_CODES,
  PIECE_UNIT_TEXT_MAX_LENGTH,
  SHELF_LIFE_DAYS_MAX,
  UNIT_FACTORS,
} from "@/constants/inventory";

import { routing } from "@/i18n/routing";

import { allergenValues } from "@/types/api";
import type { UnitCode } from "@/types/inventory";

import { maxPackages } from "@/utils/ingredients";
import { refineRequiredLocalizedText } from "@/utils/locale";

export const useIngredientFormSchema = (
  canViewPurchasing: boolean,
  recountOnTrackingRestore: boolean,
  stockEditable: boolean,
  editable: boolean,
  unitCodes: UnitCode[],
  savedUnitCode: UnitCode | undefined,
) => {
  const tValidation = useTranslations("validation");

  const shelfLifeDaysSchema = z
    .string()
    .refine((value) => !value || Number.isInteger(Number(value)), {
      error: tValidation("number.integer"),
    })
    .refine((value) => !value || Number(value) >= 1, {
      error: tValidation("number.min", { min: 1 }),
    })
    .refine((value) => !value || Number(value) <= SHELF_LIFE_DAYS_MAX, {
      error: tValidation("number.max", { max: SHELF_LIFE_DAYS_MAX }),
    });

  const ingredientFormObject = z.object({
    allergens: z.array(z.enum(allergenValues)),
    beefOrigins: z.array(z.string()),
    brand: z.string().trim().optional(),
    containsEgg: z.boolean(),
    containsFivePungent: z.boolean(),
    containsMeat: z.boolean(),
    containsMilk: z.boolean(),
    eligibleQuantity: z.string().trim(),
    geneticallyModified: z.boolean(),
    inventoryLevel: z.string().trim().optional(),
    inventoryLevelUnitText: z.string().trim().optional(),
    labelsConfirmed: z.boolean(),
    lowStockThreshold: z.string().trim().optional(),
    note: z
      .string()
      .trim()
      .refine((value) => !editable || value.length <= 500, {
        error: tValidation("inventoryNote.maxLength"),
      })
      .optional(),
    openedShelfLifeDays: shelfLifeDaysSchema,
    pieceUnitText: z.record(
      z.string(),
      z
        .string()
        .trim()
        .max(PIECE_UNIT_TEXT_MAX_LENGTH, {
          error: tValidation("localizedText.maxLength", {
            max: PIECE_UNIT_TEXT_MAX_LENGTH,
          }),
        }),
    ),
    pieceWeight: z
      .string()
      .trim()
      .refine((value) => !value || Number(value) > 0, {
        error: tValidation("number.positive"),
      }),
    porkOrigins: z.array(z.string()),
    shelfLifeDays: shelfLifeDaysSchema,
    transactionNote: z
      .string()
      .trim()
      .max(500, { error: tValidation("inventoryNote.maxLength") })
      .optional(),
    price: z.string().trim(),
    recipeId: z.string(),
    supplierId: z.string().trim().optional(),
    name: z
      .record(z.string(), z.string().trim())
      .superRefine(
        refineRequiredLocalizedText(tValidation("localizedText.required")),
      ),
    unitCode: z.string().pipe(
      z.enum(unitCodes, {
        error: tValidation("unitCode.notSelected"),
      }),
    ),
    unlimitedStock: z.boolean(),
    url: z
      .string()
      .trim()
      .refine(
        (value) =>
          !value || z.url({ protocol: /^https?$/ }).safeParse(value).success,
        { error: tValidation("url.invalid") },
      )
      .optional(),
  });

  return ingredientFormObject
    .superRefine(
      (
        { eligibleQuantity, inventoryLevel, price, recipeId, unlimitedStock },
        ctx,
      ) => {
        if (!recipeId && !eligibleQuantity)
          ctx.addIssue({
            code: "custom",
            message: tValidation("eligibleQuantity.required"),
            path: ["eligibleQuantity"],
          });

        if (!recipeId && canViewPurchasing && !price)
          ctx.addIssue({
            code: "custom",
            message: tValidation("price.required"),
            path: ["price"],
          });

        if (recountOnTrackingRestore && !unlimitedStock && !inventoryLevel)
          ctx.addIssue({
            code: "custom",
            message: tValidation("inventoryLevel.required"),
            path: ["inventoryLevel"],
          });
      },
      {
        when: ({ value }) =>
          ingredientFormObject
            .pick({
              eligibleQuantity: true,
              inventoryLevel: true,
              price: true,
              recipeId: true,
              unlimitedStock: true,
            })
            .safeParse(value).success,
      },
    )
    .superRefine(
      (
        {
          eligibleQuantity,
          inventoryLevel,
          lowStockThreshold,
          pieceUnitText,
          pieceWeight,
          recipeId,
          unitCode,
          unlimitedStock,
        },
        ctx,
      ) => {
        if (pieceWeight && BASE_UNIT_CODES[unitCode] === "GRM")
          for (const lang of routing.locales)
            if (!pieceUnitText[lang])
              ctx.addIssue({
                code: "custom",
                message: tValidation("localizedText.required"),
                path: ["pieceUnitText", lang],
              });

        if (
          savedUnitCode &&
          BASE_UNIT_CODES[unitCode] !== savedUnitCode &&
          stockEditable &&
          !unlimitedStock &&
          !inventoryLevel
        )
          ctx.addIssue({
            code: "custom",
            message: tValidation("inventoryLevel.requiredOnUnitChange"),
            path: ["inventoryLevel"],
          });

        const max = maxPackages(
          (recipeId ? 1 : Number(eligibleQuantity)) * UNIT_FACTORS[unitCode],
        );
        if (max === undefined || unlimitedStock) return;

        for (const [field, value, checked] of [
          ["inventoryLevel", inventoryLevel, stockEditable],
          ["lowStockThreshold", lowStockThreshold, editable],
        ] as const)
          if (checked && value && Number(value) > max)
            ctx.addIssue({
              code: "custom",
              message: tValidation("number.max", { max }),
              path: [field],
            });
      },
    );
};

export type IngredientFormInput = z.input<
  ReturnType<typeof useIngredientFormSchema>
>;

export type IngredientFormOutput = z.output<
  ReturnType<typeof useIngredientFormSchema>
>;
