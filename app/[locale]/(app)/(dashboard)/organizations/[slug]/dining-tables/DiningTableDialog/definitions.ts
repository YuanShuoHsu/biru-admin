import { useTranslations } from "next-intl";
import * as z from "zod";

import { DINE_IN_MAX_TABLE_COUNT } from "@/constants/dineIn";
import {
  MAX_TABLE_SEATS,
  MAX_TABLES_PER_REQUEST,
} from "@/constants/diningTables";

const integerString = (max: number, error: string) =>
  z
    .string()
    .refine((value) => /^[1-9]\d*$/.test(value) && Number(value) <= max, {
      error,
    });

export const useDiningTableFormSchema = () => {
  const tValidation = useTranslations("validation");

  const partySize = integerString(
    MAX_TABLE_SEATS,
    tValidation("tablePartySize.invalid", { max: MAX_TABLE_SEATS }),
  );
  const tableNumber = integerString(
    DINE_IN_MAX_TABLE_COUNT,
    tValidation("tableNumber.invalid", { max: DINE_IN_MAX_TABLE_COUNT }),
  );

  return z
    .object({
      firstTable: tableNumber,
      lastTable: tableNumber,
      maxPartySize: partySize,
      minPartySize: partySize,
    })
    .refine(
      ({ firstTable, lastTable }) => {
        const count = Number(lastTable) - Number(firstTable) + 1;

        return count >= 1 && count <= MAX_TABLES_PER_REQUEST;
      },
      {
        error: tValidation("tableNumber.range", {
          max: MAX_TABLES_PER_REQUEST,
        }),
        path: ["lastTable"],
      },
    )
    .refine(
      ({ maxPartySize, minPartySize }) =>
        Number(maxPartySize) >= Number(minPartySize),
      { error: tValidation("tablePartySize.range"), path: ["maxPartySize"] },
    );
};

export type DiningTableForm = z.infer<
  ReturnType<typeof useDiningTableFormSchema>
>;
