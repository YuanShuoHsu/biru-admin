"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";

import { useInvoicePrinterStatus } from "@/hooks/useOrderActions";

import { Print } from "@mui/icons-material";
import { Button, DialogContentText, Tooltip } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface QrCardPrintButtonProps {
  confirmMessage?: string;
  label: string;
  organizationSlug: string;
  path: string;
}

const QrCardPrintButton = ({
  confirmMessage,
  label,
  organizationSlug,
  path,
}: QrCardPrintButtonProps) => {
  const [printing, setPrinting] = useState(false);

  const { setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const status = useInvoicePrinterStatus(organizationSlug);
  const blocked = !!status && !status.online;

  const print = async () => {
    await fetcher(`/api/organizations/${organizationSlug}/${path}`, {
      method: "POST",
    });
    enqueueSnackbar(tOrganizations("inStore.print.success"), {
      variant: "success",
    });
  };

  const handlePrint = async () => {
    setPrinting(true);

    try {
      await print();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setPrinting(false);
    }
  };

  const handleConfirmPrint = () =>
    setDialog({
      content: <DialogContentText>{confirmMessage}</DialogContentText>,
      onConfirm: print,
      open: true,
      title: label,
    });

  return (
    <Tooltip
      title={
        blocked
          ? tOrganizations(
              `inStore.print.blocked.${status.configured ? "offline" : "notConfigured"}`,
            )
          : tOrganizations("inStore.print.description")
      }
    >
      <span>
        <Button
          disabled={blocked}
          loading={printing}
          loadingPosition="start"
          onClick={confirmMessage ? handleConfirmPrint : handlePrint}
          startIcon={<Print />}
          variant="outlined"
        >
          {label}
        </Button>
      </span>
    </Tooltip>
  );
};

export default QrCardPrintButton;
