"use client";

import { useTranslations } from "next-intl";
import { closeSnackbar, type SnackbarKey } from "notistack";

import { Close } from "@mui/icons-material";
import { IconButton } from "@mui/material";

interface SnackbarCloseButtonProps {
  snackbarId: SnackbarKey;
}

const SnackbarCloseButton = ({ snackbarId }: SnackbarCloseButtonProps) => {
  const tDialog = useTranslations("dialog");

  return (
    <IconButton
      aria-label={tDialog("close")}
      color="inherit"
      onClick={() => closeSnackbar(snackbarId)}
      size="small"
    >
      <Close fontSize="small" />
    </IconButton>
  );
};

export default SnackbarCloseButton;
