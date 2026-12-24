import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { DRINK_FACT_FIELDS, DRINK_ORIGIN_FIELDS } from "@/constants/catalog";

const QUANTITATIVE_KEYS = ["unitText", "value"] as const;

const CUSTOMER_KEYS = ["email", "name", "remark", "telephone"] as const;

const WAITLIST_GROUP_KEYS = ["prefix", "minPartySize", "maxPartySize"] as const;

const NUTRITION_KEYS = [
  "calories",
  "carbohydrateContent",
  "cholesterolContent",
  "fatContent",
  "fiberContent",
  "proteinContent",
  "saturatedFatContent",
  "servingSize",
  "sodiumContent",
  "sugarContent",
  "transFatContent",
  "unsaturatedFatContent",
] as const;

const DATE_PERIOD_FIELDS = [
  "childcareReductionPeriods",
  "nursingPeriods",
  "pregnancyPeriods",
  "studentVacations",
  "workPermits",
] as const;

export const useAuditLogObjectLabels = () => {
  const tAttendance = useTranslations("attendance");
  const tAudit = useTranslations("audit");
  const tCatalog = useTranslations("catalog");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");
  const tOrganizations = useTranslations("organizations");

  return useMemo<Record<string, Record<string, string>>>(
    () => ({
      ...Object.fromEntries(
        DATE_PERIOD_FIELDS.map((field) => [
          field,
          {
            from: tAttendance(`${field}.from`),
            to: tAttendance(`${field}.to`),
          },
        ]),
      ),
      breaks: {
        endsAt: tAttendance("endsAt"),
        startsAt: tAttendance("startsAt"),
      },
      drinkFacts: {
        cupSize: tAudit("field.cupSize"),
        ...Object.fromEntries(
          DRINK_FACT_FIELDS.map((key) => [key, tAudit(`drinkFacts.${key}`)]),
        ),
      },
      customer: Object.fromEntries(
        CUSTOMER_KEYS.map((key) => [
          key,
          tOrder(`checkout.customer.${key}.label`),
        ]),
      ),
      eligibleQuantity: {
        maxValue: tMenus("items.offers.eligibleQuantity.maxValue.label"),
      },
      exceptions: {
        date: tAttendance("availability.date"),
        endTime: tAttendance("endsAt"),
        startTime: tAttendance("startsAt"),
      },
      groups: Object.fromEntries(
        WAITLIST_GROUP_KEYS.map((key) => [
          key,
          tOrganizations(`waitlist.groups.${key}.label`),
        ]),
      ),
      ingredientOrigins: Object.fromEntries(
        DRINK_ORIGIN_FIELDS.map((key) => [
          key,
          tCatalog(`items.ingredientOrigins.${key}`),
        ]),
      ),
      inventoryLevel: Object.fromEntries(
        QUANTITATIVE_KEYS.map((key) => [
          key,
          tMenus(`items.offers.inventoryLevel.${key}.label`),
        ]),
      ),
      items: {
        amount: tAudit("field.amount"),
        menuItemName: tAudit("field.menuItem"),
        orderItemId: tAudit("refundItem.orderItemId"),
        quantity: tAudit("refundItem.quantity"),
        unitPrice: tAudit("refundItem.unitPrice"),
      },
      nutrition: Object.fromEntries(
        NUTRITION_KEYS.map((key) => [key, tAudit(`nutrition.${key}`)]),
      ),
      priceSpecification: {
        price: tMenus("items.offers.priceSpecification.price.label"),
        validFrom: tMenus("items.offers.priceSpecification.validFrom.label"),
        validThrough: tMenus(
          "items.offers.priceSpecification.validThrough.label",
        ),
      },
      weekly: {
        endTime: tAttendance("endsAt"),
        startTime: tAttendance("startsAt"),
        weekday: tAttendance("weekday"),
      },
      weeklyMinutesHistory: {
        from: tAudit("field.effectiveDate"),
        minutes: tAudit("field.weeklyMinutes"),
      },
    }),
    [tAttendance, tAudit, tCatalog, tMenus, tOrder, tOrganizations],
  );
};
