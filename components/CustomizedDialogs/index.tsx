// https://mui.com/material-ui/react-dialog/#FormDialog.tsx
// https://mui.com/material-ui/react-dialog/#system-CustomizedDialogs.tsx

"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";

import Transition from "@/components/CustomizedDialogs/Transition";

import { Close } from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Stack,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";
import { useUploadAvatarStore } from "@/providers/upload-avatar-store-provider";

import { getErrorMessage } from "@/utils/errors";

const BootstrapDialog = styled(Dialog)(({ theme }) => ({
  "& .MuiDialogContent-root": {
    padding: theme.spacing(2),
  },
  "& .MuiDialogActions-root": {
    padding: theme.spacing(1),
  },
}));

const HeaderStack = styled(Stack)(({ theme }) => ({
  padding: theme.spacing(1.5, 1, 1.5, 2),
  flexShrink: 0,
  flexDirection: "row",
  alignItems: "flex-start",
  gap: theme.spacing(1),
}));

const StyledDialogTitle = styled(DialogTitle)(({ theme }) => ({
  minWidth: 0,
  padding: theme.spacing(0.5, 0),
  flex: 1,
  overflowWrap: "anywhere",
}));

const StyledIconButton = styled(IconButton)(({ theme }) => ({
  color: theme.vars.palette.text.secondary,
}));

const CustomizedDialogs = () => {
  const [cancelLoading, setCancelLoading] = useState(false);

  const {
    cancelText,
    closeDialog,
    confirmLoading,
    confirmText,
    container,
    content,
    contentText,
    formId,
    maxWidth,
    onCancel,
    onConfirm,
    onExited,
    open,
    resetDialog,
    setDialog,
    showCancel,
    showConfirm,
    title,
  } = useDialogStore((state) => state);
  const { processing, resetUploadAvatar } = useUploadAvatarStore(
    (state) => state,
  );

  const loading = cancelLoading || confirmLoading || processing;

  const { enqueueSnackbar } = useSnackbar();

  const tDialog = useTranslations("dialog");

  const handleClose = async () => {
    if (loading) return;

    setCancelLoading(true);

    try {
      await onCancel?.();
      closeDialog();
    } catch (error) {
      const message = getErrorMessage(error);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setCancelLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (loading) return;

    setDialog({ confirmLoading: true });

    try {
      await onConfirm?.();
      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setDialog({ confirmLoading: false });
    }
  };

  const handleExited = () => {
    resetDialog();
    resetUploadAvatar();
    onExited?.();
  };

  return (
    <BootstrapDialog
      aria-labelledby="customized-dialog-title"
      aria-describedby={
        contentText ? "customized-dialog-description" : undefined
      }
      container={container}
      fullWidth
      maxWidth={maxWidth}
      onClose={showCancel ? handleClose : undefined}
      open={open}
      scroll="body"
      slotProps={{ transition: { onExited: handleExited } }}
      slots={{ transition: Transition }}
    >
      <HeaderStack>
        <StyledDialogTitle id="customized-dialog-title">
          {title}
        </StyledDialogTitle>
        <StyledIconButton aria-label={tDialog("close")} onClick={handleClose}>
          <Close />
        </StyledIconButton>
      </HeaderStack>
      <DialogContent dividers>
        {contentText && (
          <DialogContentText id="customized-dialog-description">
            {contentText}
          </DialogContentText>
        )}
        {content}
      </DialogContent>
      <DialogActions>
        {showCancel && (
          <Button
            loading={cancelLoading}
            loadingPosition="end"
            onClick={handleClose}
          >
            {cancelText || tDialog(showConfirm ? "cancel" : "close")}
          </Button>
        )}
        {showConfirm && (
          <Button
            autoFocus={!formId}
            form={formId}
            loading={confirmLoading || processing}
            loadingPosition="end"
            onClick={formId ? undefined : handleConfirm}
            type={formId ? "submit" : "button"}
          >
            {confirmText || tDialog("confirm")}
          </Button>
        )}
      </DialogActions>
    </BootstrapDialog>
  );
};

export default CustomizedDialogs;
