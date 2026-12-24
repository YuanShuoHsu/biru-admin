"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import useSWR from "swr";

import ErrorAlert from "@/components/ErrorAlert";

import { Alert, CircularProgress } from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  CatalogItem,
  CatalogItemReferenceListResponse,
} from "@/types/catalog";

import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const StyledCircularProgress = styled(CircularProgress)({
  alignSelf: "center",
});

interface ItemCombosAlertProps {
  itemId: CatalogItem["id"];
  messageKey: "actions.deleteItem.combos" | "discontinued.combos";
}

const ItemCombosAlert = ({ itemId, messageKey }: ItemCombosAlertProps) => {
  const format = useFormatter();
  const locale = useLocale();
  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");

  const { data, error, isValidating, mutate } =
    useSWR<CatalogItemReferenceListResponse>(
      `/api/catalog/items/${itemId}/combos`,
      fetcher,
      { onError: () => {} },
    );

  return (
    <>
      {isValidating && (
        <StyledCircularProgress aria-label={tCommon("loading")} size={24} />
      )}
      {error && <ErrorAlert onRetry={() => mutate()} />}
      {!!data?.total && (
        <Alert severity="warning">
          {tCatalog(`items.${messageKey}`, {
            names: format.list(
              data.data.map(({ name }) => localize(name, locale)),
            ),
          })}
        </Alert>
      )}
    </>
  );
};

export default ItemCombosAlert;
