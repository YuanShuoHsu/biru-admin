"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";

import { Upgrade } from "@mui/icons-material";
import { DialogContentText, IconButton, Tooltip } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface PromoteButtonProps {
  kind: "item" | "modifierGroup" | "section";
  mutate: () => void;
  name: string;
  resourceUrl: string;
}

const PromoteButton = ({
  kind,
  mutate,
  name,
  resourceUrl,
}: PromoteButtonProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tCatalog = useTranslations("catalog");

  const handlePromote = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tCatalog.rich(`promote.confirm.${kind}`, {
            bold: (chunks) => <strong>{chunks}</strong>,
            name,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`${resourceUrl}/promote`, { method: "POST" });

          enqueueSnackbar(tCatalog("promote.success", { name }), {
            variant: "success",
          });
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }

        mutate();
      },
      open: true,
      title: tCatalog("promote.title"),
    });

  return (
    <Tooltip title={tCatalog("promote.title")}>
      <IconButton onClick={handlePromote} size="small">
        <Upgrade fontSize="small" />
      </IconButton>
    </Tooltip>
  );
};

export default PromoteButton;
