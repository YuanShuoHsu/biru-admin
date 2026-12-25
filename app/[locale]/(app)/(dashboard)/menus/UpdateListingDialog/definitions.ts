import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  getPickupMaxLeadMinutes,
  PICKUP_MAX_ADVANCE_DAYS,
} from "@/constants/pickup";

import { itemAvailabilityValues, orderModeValues } from "@/types/api";

import {
  hasIncompleteOpeningHours,
  hasOpeningHoursConflict,
} from "@/utils/openingHours";
import { isWithinPrice } from "@/utils/salePrice";

export const useListingFormSchema = (suggestedPrice?: string | null) => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      availableModes: z
        .array(z.enum(orderModeValues))
        .min(1, { error: tValidation("availableModes.notSelected") }),
      kitchenStationId: z.string().nullable(),
      offer: z.object({
        price: z.string().trim(),
        availability: z.enum(itemAvailabilityValues),
        availableHours: z
          .string()
          .trim()
          .optional()
          .refine((value) => !value || !hasIncompleteOpeningHours(value))
          .refine((value) => !value || !hasOpeningHoursConflict(value)),
        inventoryLevel: z
          .object({
            unitText: z.string().trim().optional(),
            value: z
              .string()
              .refine((value) => !value || Number.isInteger(Number(value)), {
                error: tValidation("number.integer"),
              })
              .optional(),
          })
          .optional(),
        dailyLimit: z
          .string()
          .refine((value) => !value || Number.isInteger(Number(value)), {
            error: tValidation("number.integer"),
          })
          .optional(),
        eligibleQuantity: z
          .object({
            maxValue: z
              .string()
              .refine((value) => !value || Number.isInteger(Number(value)), {
                error: tValidation("number.integer"),
              })
              .optional(),
          })
          .optional(),
        deliveryLeadTimeMinutes: z
          .string()
          .refine((value) => !value || Number.isInteger(Number(value)), {
            error: tValidation("number.integer"),
          })
          .refine(
            (value) =>
              !value ||
              Number(value) <= getPickupMaxLeadMinutes(PICKUP_MAX_ADVANCE_DAYS),
            {
              error: tValidation("number.max", {
                max: getPickupMaxLeadMinutes(PICKUP_MAX_ADVANCE_DAYS),
              }),
            },
          )
          .optional(),
        priceSpecification: z
          .object({
            price: z.string().trim().optional(),
            validFrom: z.string().trim().optional(),
            validThrough: z.string().trim().optional(),
          })
          .refine(
            ({ price, validFrom, validThrough }) => {
              if (!price || !validFrom || !validThrough) return true;
              return validFrom <= validThrough;
            },
            {
              message: tValidation("validFrom.order"),
              path: ["validThrough"],
            },
          )
          .optional(),
      }),
    })
    .refine(
      ({ offer: { price, priceSpecification } }) =>
        isWithinPrice(priceSpecification?.price, price || suggestedPrice),
      {
        message: tValidation("salePrice.abovePrice"),
        path: ["offer", "priceSpecification", "price"],
      },
    )
    .refine(
      ({ offer: { dailyLimit, eligibleQuantity } }) =>
        !eligibleQuantity?.maxValue || !!dailyLimit,
      {
        message: tValidation("eligibleQuantityMaxValue.dailyLimitRequired"),
        path: ["offer", "eligibleQuantity", "maxValue"],
      },
    )
    .refine(
      ({ offer: { dailyLimit, eligibleQuantity } }) =>
        !eligibleQuantity?.maxValue ||
        !dailyLimit ||
        Number(eligibleQuantity.maxValue) <= Number(dailyLimit),
      {
        message: tValidation("eligibleQuantityMaxValue.exceedsDailyLimit"),
        path: ["offer", "eligibleQuantity", "maxValue"],
      },
    );
};

export type ListingForm = z.infer<ReturnType<typeof useListingFormSchema>>;
