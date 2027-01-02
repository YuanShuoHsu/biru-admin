import type { Ref } from "react";

import {
  Checkbox,
  FormControl,
  FormControlLabel,
  FormHelperText,
} from "@mui/material";

interface BuyerConsentFieldProps {
  checked: boolean;
  disabled: boolean;
  errorMessage?: string;
  inputRef: Ref<HTMLInputElement>;
  label: string;
  onChange: (checked: boolean) => void;
}

const BuyerConsentField = ({
  checked,
  disabled,
  errorMessage,
  inputRef,
  label,
  onChange,
}: BuyerConsentFieldProps) => (
  <FormControl disabled={disabled} error={!!errorMessage} required>
    <FormControlLabel
      control={
        <Checkbox
          checked={checked}
          onChange={(_, nextChecked) => onChange(nextChecked)}
          slotProps={{ input: { ref: inputRef } }}
        />
      }
      label={label}
    />
    {errorMessage && <FormHelperText>{errorMessage}</FormHelperText>}
  </FormControl>
);

export default BuyerConsentField;
