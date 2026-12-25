"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { ArrowDownward, ArrowUpward, Close } from "@mui/icons-material";
import {
  Autocomplete,
  type AutocompleteProps,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  TextField,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const EntryListItem = styled(ListItem)({
  flexWrap: "wrap",

  "& > .MuiListItemText-root": {
    flexBasis: 0,
  },
});

interface OrderedPickerEntry {
  content?: ReactNode;
  key: string;
  primary: ReactNode;
  secondary?: ReactNode;
}

interface OrderedPickerFieldProps<T>
  extends Pick<
    AutocompleteProps<T, false, false, false>,
    "filterOptions" | "getOptionKey" | "getOptionLabel" | "groupBy"
  > {
  entries: OrderedPickerEntry[];
  error?: string;
  helperText: string;
  label: string;
  loading: boolean;
  onAdd: (option: T) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
  onRemove: (index: number) => void;
  options: T[];
  placeholder: string;
}

const OrderedPickerField = <T,>({
  entries,
  error,
  helperText,
  label,
  loading,
  onAdd,
  onMove,
  onRemove,
  options,
  placeholder,
  ...autocompleteProps
}: OrderedPickerFieldProps<T>) => {
  const [inputValue, setInputValue] = useState("");

  const tCatalog = useTranslations("catalog");

  return (
    <Stack>
      <Autocomplete
        {...autocompleteProps}
        fullWidth
        inputValue={inputValue}
        loading={loading}
        onChange={(_event, option) => {
          if (option) onAdd(option);
        }}
        onInputChange={(_event, value, reason) =>
          setInputValue(reason === "input" ? value : "")
        }
        options={options}
        renderInput={(params) => (
          <TextField
            {...params}
            error={!!error}
            helperText={error || helperText}
            label={label}
            placeholder={placeholder}
          />
        )}
        value={null}
      />
      {entries.length > 0 && (
        <List dense disablePadding>
          {entries.map(({ content, key, primary, secondary }, index) => (
            <EntryListItem disableGutters key={key}>
              <ListItemText primary={primary} secondary={secondary} />
              <Tooltip title={tCatalog("items.orderedPicker.moveUp")}>
                <span>
                  <IconButton
                    aria-label={tCatalog("items.orderedPicker.moveUp")}
                    disabled={index === 0}
                    onClick={() => onMove(index, index - 1)}
                    size="small"
                  >
                    <ArrowUpward fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title={tCatalog("items.orderedPicker.moveDown")}>
                <span>
                  <IconButton
                    aria-label={tCatalog("items.orderedPicker.moveDown")}
                    disabled={index === entries.length - 1}
                    onClick={() => onMove(index, index + 1)}
                    size="small"
                  >
                    <ArrowDownward fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title={tCatalog("items.orderedPicker.remove")}>
                <IconButton
                  color="error"
                  onClick={() => onRemove(index)}
                  size="small"
                >
                  <Close fontSize="small" />
                </IconButton>
              </Tooltip>
              {content}
            </EntryListItem>
          ))}
        </List>
      )}
    </Stack>
  );
};

export default OrderedPickerField;
