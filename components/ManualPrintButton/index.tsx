"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";

import ManualPrintDialog from "@/components/ManualPrintDialog";

import { useInvoicePrinterStatus } from "@/hooks/useOrderActions";

import { Print } from "@mui/icons-material";
import { Button, Tooltip } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { RecipeRatioText } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface ManualPrintButtonProps {
  organizationSlug: string;
  recipeId?: string;
}

const ManualPrintButton = ({
  organizationSlug,
  recipeId,
}: ManualPrintButtonProps) => {
  const [loading, setLoading] = useState(false);

  const { setDialog } = useDialogStore((state) => state);

  const tInventory = useTranslations("inventory");
  const tOrganizations = useTranslations("organizations");

  const status = useInvoicePrinterStatus(organizationSlug);
  const blocked = !!status && !status.online;

  if (!organizationSlug) return null;

  const title = recipeId
    ? tInventory("recipes.actions.printRecipeRatio.title")
    : tOrganizations("manualPrint.title");

  const handleClick = async () => {
    setLoading(true);

    try {
      const text = recipeId
        ? (
            await fetcher<RecipeRatioText>(
              `/api/recipes/${recipeId}/ratio-text`,
            )
          ).text
        : "";

      setDialog({
        content: (
          <ManualPrintDialog organizationSlug={organizationSlug} text={text} />
        ),
        formId: "manual-print-form",
        open: true,
        title,
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Tooltip
      title={
        blocked
          ? tOrganizations(
              `inStore.print.blocked.${status.configured ? "offline" : "notConfigured"}`,
            )
          : tOrganizations("manualPrint.description")
      }
    >
      <span>
        <Button
          disabled={blocked}
          loading={loading}
          loadingPosition="start"
          onClick={handleClick}
          size="small"
          startIcon={<Print />}
          variant="outlined"
        >
          {title}
        </Button>
      </span>
    </Tooltip>
  );
};

export default ManualPrintButton;
