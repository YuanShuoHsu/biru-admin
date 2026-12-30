"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";

import CopyField from "@/components/CopyField";

import { apiClient } from "@/lib/api-client";

import { Alert, Button, DialogContentText, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { Partner } from "@/types/partners";

import { getErrorMessage } from "@/utils/errors";
import { getHref } from "@/utils/href";
import { storefrontHref } from "@/utils/storefront";

const ContentStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface ResultsLinkDialogProps {
  mutate: () => void;
  partner: Pick<Partner, "id" | "resultsTokenCreatedAt">;
}

const ResultsLinkDialog = ({
  mutate,
  partner: { id: partnerId, resultsTokenCreatedAt },
}: ResultsLinkDialogProps) => {
  const [createdAt, setCreatedAt] = useState(resultsTokenCreatedAt);
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  const format = useFormatter();

  const locale = useLocale();

  const tPartners = useTranslations("partners");

  const run = async (action: () => Promise<void>) => {
    try {
      setLoading(true);

      await action();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () =>
    run(async () => {
      const { data } = await apiClient.POST(
        "/api/partners/{partnerId}/results-link",
        { params: { path: { partnerId } } },
      );
      if (!data) return;

      setToken(data.token);
      setCreatedAt(new Date().toISOString());
    });

  const handleRemove = () =>
    run(async () => {
      await apiClient.DELETE("/api/partners/{partnerId}/results-link", {
        params: { path: { partnerId } },
      });

      setToken(null);
      setCreatedAt(null);
      enqueueSnackbar(tPartners("resultsLink.removed"), { variant: "success" });
    });

  return (
    <ContentStack>
      <DialogContentText>
        {tPartners("resultsLink.description")}
      </DialogContentText>
      {token ? (
        <>
          <CopyField
            label={tPartners("resultsLink.label")}
            value={storefrontHref(
              locale,
              getHref("/partner-results", { token }),
            )}
          />
          <Alert severity="warning">{tPartners("resultsLink.once")}</Alert>
        </>
      ) : (
        createdAt && (
          <Alert severity="info">
            {tPartners("resultsLink.createdAt", {
              date: format.dateTime(new Date(createdAt), "short"),
            })}
          </Alert>
        )
      )}
      <ActionsStack direction="row">
        <Button loading={loading} onClick={handleCreate} variant="outlined">
          {tPartners(`resultsLink.${createdAt ? "replace" : "create"}`)}
        </Button>
        {createdAt && (
          <Button color="error" loading={loading} onClick={handleRemove}>
            {tPartners("resultsLink.remove")}
          </Button>
        )}
      </ActionsStack>
    </ContentStack>
  );
};

export default ResultsLinkDialog;
