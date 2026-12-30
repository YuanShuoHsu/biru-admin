"use client";

import { useTranslations } from "next-intl";

import { useCountBelow } from "@/hooks/useCountBelow";

import { List, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledList = styled(List)({
  maxHeight: "50vh",
  overflowY: "auto",
});

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

interface ItemListProps {
  children: React.ReactNode;
  itemIds: string[];
}

const ItemList = ({ children, itemIds }: ItemListProps) => {
  const { count, listRef } = useCountBelow<HTMLUListElement>(
    itemIds.join(),
    "self",
  );

  const tOrders = useTranslations("orders");

  return (
    <>
      <StyledList ref={listRef}>{children}</StyledList>
      {!!count && (
        <BoldTypography align="center" color="warning">
          {tOrders("kitchen.moreItems", { count })}
        </BoldTypography>
      )}
    </>
  );
};

export default ItemList;
