"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback } from "react";

export const useTablesLabel = () => {
  const format = useFormatter();

  const tDiningTables = useTranslations("organizations.diningTables");

  return useCallback(
    (tableNumbers: number[]) =>
      format.list(
        tableNumbers.map((number) => tDiningTables("table", { number })),
      ),
    [format, tDiningTables],
  );
};
