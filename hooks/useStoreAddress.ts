import { useFormatter, useLocale } from "next-intl";

import { LocaleEnum } from "@/enums/Locale";

import type { OrganizationResponse } from "@/types/organizations";

const HOME_COUNTRY_CODE = "TW";

type StoreAddress = Pick<
  OrganizationResponse,
  | "addressCountry"
  | "addressLocality"
  | "addressRegion"
  | "extendedAddress"
  | "postalCode"
  | "streetAddress"
>;

export const useStoreAddress = () => {
  const format = useFormatter();
  const locale = useLocale();

  return ({
    addressCountry,
    addressLocality,
    addressRegion,
    extendedAddress,
    postalCode,
    streetAddress,
  }: StoreAddress) => {
    const isHomeCountry = addressCountry === HOME_COUNTRY_CODE;

    if (isHomeCountry && locale !== LocaleEnum.En)
      return [
        postalCode,
        [addressRegion, addressLocality, streetAddress, extendedAddress]
          .filter(Boolean)
          .join(""),
      ]
        .filter(Boolean)
        .join(" ");

    const countryLabel =
      isHomeCountry || !addressCountry
        ? null
        : format.displayName(addressCountry, { type: "region" });
    const groups = [
      [streetAddress, extendedAddress],
      [addressLocality],
      [addressRegion],
      [postalCode],
      [countryLabel],
    ];

    return (locale === LocaleEnum.En ? groups : groups.toReversed())
      .flat()
      .filter(Boolean)
      .join(", ");
  };
};
