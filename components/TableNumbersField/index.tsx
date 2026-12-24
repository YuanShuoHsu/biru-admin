import { useTranslations } from "next-intl";

import { Autocomplete, TextField } from "@mui/material";

interface TableNumbersFieldProps {
  error?: string;
  getOptionDisabled?: (tableNumber: number) => boolean;
  onChange: (tableNumbers: number[]) => void;
  options: number[];
  value: number[];
}

const TableNumbersField = ({
  error,
  getOptionDisabled,
  onChange,
  options,
  value,
}: TableNumbersFieldProps) => {
  const tDiningTables = useTranslations("organizations.diningTables");

  return (
    <Autocomplete
      disableCloseOnSelect
      fullWidth
      getOptionDisabled={getOptionDisabled}
      getOptionLabel={(number) => tDiningTables("table", { number })}
      multiple
      onChange={(_, tableNumbers) => onChange(tableNumbers)}
      options={options}
      renderInput={(params) => (
        <TextField
          {...params}
          error={!!error}
          helperText={error}
          label={tDiningTables("combinations.tables")}
          required
        />
      )}
      value={value}
    />
  );
};

export default TableNumbersField;
