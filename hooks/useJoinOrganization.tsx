import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback } from "react";

import { DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrganizationResponse } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const useJoinOrganization = (onJoined: () => void) => {
  const { setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  return useCallback(
    ({ id, name }: Pick<OrganizationResponse, "id" | "name">) => {
      setDialog({
        content: (
          <DialogContentText>
            {tOrganizations.rich("actions.joinAsPlatformAdmin.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              `/api/organizations/${id}/platform-admin-membership`,
              { method: "POST" },
            );

            enqueueSnackbar(
              tOrganizations("actions.joinAsPlatformAdmin.success", { name }),
              { variant: "success" },
            );

            onJoined();
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }
        },
        open: true,
        title: tOrganizations("actions.joinAsPlatformAdmin.title"),
      });
    },
    [onJoined, setDialog, tOrganizations],
  );
};
