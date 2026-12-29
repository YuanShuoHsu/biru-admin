"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import CopyField from "@/components/CopyField";
import ErrorAlert from "@/components/ErrorAlert";
import { StyledCardContent } from "@/components/FormCard";

import {
  PRINTER_PROBLEM_COLORS,
  PRINTER_STATUS_REFRESH_MS,
} from "@/constants/orders";

import {
  Alert,
  Button,
  Card,
  Chip,
  DialogContentText,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { PrinterCredentials, PrinterSetting } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const PATHS = {
  invoicePrinter: "invoice-printer",
  labelPrinter: "label-printer",
};

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const CardsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

interface PrinterCardProps {
  closed: boolean;
  kind: "invoicePrinter" | "labelPrinter";
  organizationSlug: string;
}

const PrinterCard = ({ closed, kind, organizationSlug }: PrinterCardProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tOrders = useTranslations("orders");
  const tOrganizations = useTranslations("organizations");

  const printerUrl = `/api/organizations/${organizationSlug}/${PATHS[kind]}`;

  const { data, error, mutate } = useSWR<PrinterSetting>(printerUrl, {
    refreshInterval: PRINTER_STATUS_REFRESH_MS,
  });

  const [credentials, setCredentials] = useState<PrinterCredentials | null>(
    null,
  );

  const [settingUp, setSettingUp] = useState(false);

  const register = async () => {
    try {
      const registered = await fetcher<PrinterCredentials>(printerUrl, {
        method: "PUT",
      });

      setCredentials(registered);

      if (registered.queuedCount)
        enqueueSnackbar(
          tOrganizations("inStore.invoicePrinter.queued", {
            count: registered.queuedCount,
          }),
          { variant: "info" },
        );
    } finally {
      await mutate();
    }
  };

  const handleSetup = async () => {
    setSettingUp(true);

    try {
      await register();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setSettingUp(false);
    }
  };

  const handleReset = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tOrganizations(`inStore.${kind}.resetConfirm`)}
        </DialogContentText>
      ),
      onConfirm: register,
      open: true,
      title: tOrganizations(`inStore.${kind}.reset`),
    });

  const handleRemove = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tOrganizations(`inStore.${kind}.removeConfirm`)}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(printerUrl, { method: "DELETE" });
          setCredentials(null);
          enqueueSnackbar(tOrganizations(`inStore.${kind}.removeSuccess`), {
            variant: "success",
          });
        } finally {
          await mutate();
        }
      },
      open: true,
      title: tOrganizations(`inStore.${kind}.remove`),
    });

  const printer = credentials ?? data?.printer;
  const status = data?.printer ?? printer;

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <ActionsStack direction="row">
          <BoldTypography color="textSecondary" variant="subtitle2">
            {tOrganizations(`inStore.${kind}.label`)}
          </BoldTypography>
          {status && (
            <Chip
              color={status.online ? "success" : "error"}
              label={tOrganizations(
                status.online
                  ? `inStore.${kind}.online`
                  : `inStore.${kind}.offline`,
              )}
              size="small"
              variant="outlined"
            />
          )}
          {status?.online && status.problem && (
            <Chip
              color={PRINTER_PROBLEM_COLORS[status.problem]}
              label={tOrders(`labelPrinter.problem.${status.problem}`)}
              size="small"
              variant="outlined"
            />
          )}
        </ActionsStack>
        <Typography variant="body2">
          {tOrganizations(`inStore.${kind}.description`)}
        </Typography>
        {!data && error && <ErrorAlert onRetry={() => mutate()} />}
        {printer ? (
          <>
            <Alert severity="info">
              {tOrganizations(`inStore.${kind}.steps`)}
            </Alert>
            <CardsStack>
              <CopyField
                label={tOrganizations(`inStore.${kind}.username`)}
                value={printer.username}
              />
              {credentials && (
                <CopyField
                  label={tOrganizations(`inStore.${kind}.password`)}
                  value={credentials.password}
                />
              )}
              <CopyField
                label={tOrganizations(`inStore.${kind}.url`)}
                value={printer.url}
              />
            </CardsStack>
            <Stack>
              <Typography color="textSecondary" variant="body2">
                {tOrganizations(`inStore.${kind}.lastSeenAt`)}
                {tCommon("colon")}
                {status?.lastSeenAt
                  ? format.dateTime(new Date(status.lastSeenAt), "short")
                  : tOrganizations(`inStore.${kind}.neverSeen`)}
              </Typography>
              {status?.pollIntervalMs != null && (
                <Typography color="textSecondary" variant="body2">
                  {tOrganizations(`inStore.${kind}.pollInterval`, {
                    seconds: Math.round(status.pollIntervalMs / 1000),
                  })}
                </Typography>
              )}
            </Stack>
            {credentials && (
              <Alert severity="warning">
                {tOrganizations(`inStore.${kind}.credentialsNotice`)}
              </Alert>
            )}
            <ActionsStack direction="row">
              <Button
                disabled={closed}
                onClick={handleReset}
                variant="outlined"
              >
                {tOrganizations(`inStore.${kind}.reset`)}
              </Button>
              <Button
                color="error"
                disabled={closed}
                onClick={handleRemove}
                variant="outlined"
              >
                {tOrganizations(`inStore.${kind}.remove`)}
              </Button>
            </ActionsStack>
          </>
        ) : (
          data && (
            <ActionsStack direction="row">
              <Button
                disabled={closed}
                loading={settingUp}
                onClick={handleSetup}
                variant="outlined"
              >
                {tOrganizations(`inStore.${kind}.setup`)}
              </Button>
            </ActionsStack>
          )
        )}
      </StyledCardContent>
    </Card>
  );
};

export default PrinterCard;
