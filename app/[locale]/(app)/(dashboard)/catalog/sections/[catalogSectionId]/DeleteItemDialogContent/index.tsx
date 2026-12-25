"use client";

import { useLocale, useTranslations } from "next-intl";

import ItemCombosAlert from "../ItemCombosAlert";

import { DialogContentText, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { CatalogItem } from "@/types/catalog";

import { localize } from "@/utils/locale";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

interface DeleteItemDialogContentProps {
  item: CatalogItem;
}

const DeleteItemDialogContent = ({ item }: DeleteItemDialogContentProps) => {
  const locale = useLocale();
  const tCatalog = useTranslations("catalog");

  return (
    <StyledStack>
      <DialogContentText>
        {tCatalog.rich("items.actions.deleteItem.confirm", {
          bold: (chunks) => <strong>{chunks}</strong>,
          name: localize(item.name, locale),
        })}
      </DialogContentText>
      <ItemCombosAlert
        itemId={item.id}
        messageKey="actions.deleteItem.combos"
      />
    </StyledStack>
  );
};

export default DeleteItemDialogContent;
