"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";

import { ContentCopy } from "@mui/icons-material";
import { IconButton, InputAdornment, TextField, Tooltip } from "@mui/material";

interface CopyFieldProps {
  label: string;
  value: string;
}

const CopyField = ({ label, value }: CopyFieldProps) => {
  const tCommon = useTranslations("common");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      enqueueSnackbar(
        <span>
          {tCommon.rich("copied", {
            bold: (chunks) => <strong>{chunks}</strong>,
            label,
          })}
        </span>,
        { variant: "success" },
      );
    } catch {
      enqueueSnackbar(tCommon("copyFailed"), { variant: "error" });
    }
  };

  return (
    <TextField
      fullWidth
      label={label}
      multiline
      size="small"
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <Tooltip title={tCommon("copy")}>
                <IconButton edge="end" onClick={copy} size="small">
                  <ContentCopy fontSize="small" />
                </IconButton>
              </Tooltip>
            </InputAdornment>
          ),
          readOnly: true,
        },
      }}
      value={value}
    />
  );
};

export default CopyField;
