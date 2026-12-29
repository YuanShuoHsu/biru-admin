"use client";

// 社群版沒有 listView，手機改用一個整列寬的欄位畫卡片
// https://mui.com/x/react-data-grid/list-view/

import { useTranslations } from "next-intl";
import { createContext, use, useState } from "react";

import { Button, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridRenderCellParams } from "@mui/x-data-grid";

export const CARD_FIELD = "__card__";

const ACTIONS_FIELD = "actions";

const COLLAPSED_FIELD_COUNT = 5;

interface CardFields {
  exportFields: string[];
  fields: string[];
}

export const CardFieldsContext = createContext<CardFields | null>(null);

const CardStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  paddingBlock: theme.spacing(1),
  gap: theme.spacing(0.5),
}));

const FieldStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
  gap: theme.spacing(2),
}));

const FieldLabel = styled(Typography)({
  flexShrink: 0,
});

const FieldValue = styled("div")({
  minWidth: 0,
  overflowWrap: "anywhere",
  textAlign: "end",
});

const FooterStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const isEmpty = (value: unknown) => value === null || value === "";

const CardCell = ({ api, id }: GridRenderCellParams) => {
  const [expanded, setExpanded] = useState(false);

  const tCard = useTranslations("dataGrid.card");

  const { fields } = use(CardFieldsContext)!;

  const renderField = (field: string) => {
    const params = api.getCellParams(id, field) as GridRenderCellParams;

    return (
      params.colDef.renderCell?.(params) ??
      (params.formattedValue as React.ReactNode)
    );
  };

  const [titleField, ...detailFields] = fields.filter(
    (field) =>
      field !== ACTIONS_FIELD && !isEmpty(api.getCellParams(id, field).value),
  );
  const shownFields = expanded
    ? detailFields
    : detailFields.slice(0, COLLAPSED_FIELD_COUNT);

  return (
    <CardStack>
      {titleField && (
        <Typography component="div" variant="subtitle2">
          {renderField(titleField)}
        </Typography>
      )}
      {shownFields.map((field) => (
        <FieldStack key={field}>
          <FieldLabel color="textSecondary" variant="caption">
            {api.getColumn(field)?.headerName}
          </FieldLabel>
          <FieldValue>{renderField(field)}</FieldValue>
        </FieldStack>
      ))}
      <FooterStack>
        {detailFields.length > COLLAPSED_FIELD_COUNT && (
          <Button
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
            size="small"
          >
            {tCard(expanded ? "showLess" : "showMore")}
          </Button>
        )}
        {fields.includes(ACTIONS_FIELD) && renderField(ACTIONS_FIELD)}
      </FooterStack>
    </CardStack>
  );
};

export default CardCell;
