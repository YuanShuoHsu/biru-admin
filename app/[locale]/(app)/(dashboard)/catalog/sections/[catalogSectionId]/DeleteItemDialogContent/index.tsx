"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import useSWR from "swr";

import ErrorAlert from "@/components/ErrorAlert";

import {
  Alert,
  CircularProgress,
  DialogContentText,
  Stack,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  CatalogItem,
  CatalogItemReferenceListResponse,
} from "@/types/catalog";

import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const StyledCircularProgress = styled(CircularProgress)({
  alignSelf: "center",
});

interface DeleteItemDialogContentProps {
  item: CatalogItem;
}

const DeleteItemDialogContent = ({ item }: DeleteItemDialogContentProps) => {
  const format = useFormatter();
  const locale = useLocale();
  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");

  const { data, error, isValidating, mutate } =
    useSWR<CatalogItemReferenceListResponse>(
      `/api/catalog/items/${item.id}/combos`,
      fetcher,
      { onError: () => {} },
    );

  return (
    <StyledStack>
      <DialogContentText>
        {tCatalog.rich("items.actions.deleteItem.confirm", {
          bold: (chunks) => <strong>{chunks}</strong>,
          name: localize(item.name, locale),
        })}
      </DialogContentText>
      {isValidating && (
        <StyledCircularProgress aria-label={tCommon("loading")} size={24} />
      )}
      {error && <ErrorAlert onRetry={() => mutate()} />}
      {!!data?.total && (
        <Alert severity="warning">
          {tCatalog("items.actions.deleteItem.combos", {
            names: format.list(
              data.data.map(({ name }) => localize(name, locale)),
            ),
          })}
        </Alert>
      )}
    </StyledStack>
  );
};

export default DeleteItemDialogContent;
