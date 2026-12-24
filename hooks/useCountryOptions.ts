import { useLocale } from "next-intl";
import { useMemo } from "react";

import { countries } from "@/constants/countries";

export const useCountryOptions = () => {
  const locale = useLocale();

  const regionNames = useMemo(
    () => new Intl.DisplayNames([locale], { type: "region" }),
    [locale],
  );

  const countryCodes = useMemo(
    () =>
      countries
        .map(({ code }) => code)
        // XK（科索沃）不是 ISO 3166-1 代碼，API 會拒收
        .filter((code) => code !== "XK")
        .sort((a, b) =>
          (regionNames.of(a) ?? a).localeCompare(
            regionNames.of(b) ?? b,
            locale,
          ),
        ),
    [locale, regionNames],
  );

  const countryLabel = (code: string) =>
    `${regionNames.of(code) ?? code} (${code})`;

  return { countryCodes, countryLabel };
};
