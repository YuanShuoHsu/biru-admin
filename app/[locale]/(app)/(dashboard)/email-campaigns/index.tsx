"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import EmailCampaignDialog, {
  EMAIL_CAMPAIGN_FORM_ID,
} from "./EmailCampaignDialog";
import PreviewEmailCampaignDialog, {
  PREVIEW_EMAIL_CAMPAIGN_FORM_ID,
} from "./PreviewEmailCampaignDialog";
import SendEmailCampaignDialog, {
  SEND_EMAIL_CAMPAIGN_FORM_ID,
} from "./SendEmailCampaignDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { apiClient } from "@/lib/api-client";

import {
  Add,
  Cancel,
  Delete,
  Edit,
  Send,
  Visibility,
} from "@mui/icons-material";
import {
  Button,
  Chip,
  type ChipProps,
  DialogContentText,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import {
  type GridColDef,
  type GridRenderCellParams,
  useGridApiRef,
} from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  EmailCampaign,
  EmailCampaignAudience,
  EmailCampaignListResponse,
  EmailCampaignStatus,
} from "@/types/emailCampaigns";

import {
  EMAIL_CAMPAIGN_AUDIENCE_PATH,
  EMAIL_CAMPAIGNS_PATH,
} from "@/utils/emailCampaigns";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

const PROGRESS_REFRESH_INTERVAL = 60_000;

const STATUS_COLORS: Record<EmailCampaignStatus, ChipProps["color"]> = {
  cancelled: "error",
  completed: "success",
  draft: "default",
  scheduled: "info",
  sending: "warning",
};

interface EmailCampaignsProps {
  audience: EmailCampaignAudience;
  campaigns: EmailCampaignListResponse;
}

const EmailCampaigns = ({
  audience: initialAudience,
  campaigns,
}: EmailCampaignsProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const locale = useLocale();

  const apiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tEmailCampaigns = useTranslations("emailCampaigns");

  const {
    data: { data: rows } = campaigns,
    isValidating,
    mutate,
  } = useSWR<EmailCampaignListResponse>(EMAIL_CAMPAIGNS_PATH, fetcher, {
    fallbackData: campaigns,
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
    refreshInterval: (latest) =>
      latest?.data.some(
        ({ status }) => status === "scheduled" || status === "sending",
      )
        ? PROGRESS_REFRESH_INTERVAL
        : 0,
  });

  const { data: audience = initialAudience } = useSWR<EmailCampaignAudience>(
    EMAIL_CAMPAIGN_AUDIENCE_PATH,
    fetcher,
    { fallbackData: initialAudience },
  );

  const openEditDialog = useCallback(
    (campaign: EmailCampaign | null) =>
      setDialog({
        content: <EmailCampaignDialog campaign={campaign} mutate={mutate} />,
        formId: EMAIL_CAMPAIGN_FORM_ID,
        open: true,
        title: tEmailCampaigns(
          `actions.${campaign ? "update" : "create"}.title`,
        ),
      }),
    [mutate, setDialog, tEmailCampaigns],
  );

  const openPreviewDialog = useCallback(
    (campaign: EmailCampaign) =>
      setDialog({
        confirmText: tEmailCampaigns("actions.test.title"),
        content: <PreviewEmailCampaignDialog campaign={campaign} />,
        formId: PREVIEW_EMAIL_CAMPAIGN_FORM_ID,
        open: true,
        title: tCommon("titleWithTarget", {
          target: localize(campaign.subject, locale),
          title: tEmailCampaigns("actions.preview.title"),
        }),
      }),
    [locale, setDialog, tCommon, tEmailCampaigns],
  );

  const openSendDialog = useCallback(
    (campaign: EmailCampaign) =>
      setDialog({
        content: (
          <SendEmailCampaignDialog
            audience={audience}
            campaign={campaign}
            mutate={mutate}
          />
        ),
        formId: SEND_EMAIL_CAMPAIGN_FORM_ID,
        open: true,
        title: tEmailCampaigns("actions.send.title"),
      }),
    [audience, mutate, setDialog, tEmailCampaigns],
  );

  const openConfirmDialog = useCallback(
    (
      action: "delete" | "stop" | "unschedule",
      { id, subject }: EmailCampaign,
    ) => {
      const name = localize(subject, locale);
      const params = { path: { emailCampaignId: id } };

      setDialog({
        content: (
          <DialogContentText>
            {tEmailCampaigns.rich(`actions.${action}.confirm`, {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            if (action === "delete")
              await apiClient.DELETE("/api/email-campaigns/{emailCampaignId}", {
                params,
              });
            else
              await apiClient.POST(
                "/api/email-campaigns/{emailCampaignId}/cancel",
                { params },
              );

            enqueueSnackbar(
              tEmailCampaigns(`actions.${action}.success`, { name }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tEmailCampaigns(`actions.${action}.title`),
      });
    },
    [locale, mutate, setDialog, tEmailCampaigns],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tEmailCampaigns("actions.label"),
        renderCell: ({ row }: GridRenderCellParams<EmailCampaign>) => (
          <ActionsStack direction="row">
            <Tooltip title={tEmailCampaigns("actions.preview.title")}>
              <IconButton onClick={() => openPreviewDialog(row)} size="small">
                <Visibility fontSize="small" />
              </IconButton>
            </Tooltip>
            {row.status === "draft" && (
              <>
                <Tooltip title={tEmailCampaigns("actions.update.title")}>
                  <IconButton onClick={() => openEditDialog(row)} size="small">
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={tEmailCampaigns("actions.send.title")}>
                  <IconButton
                    color="primary"
                    onClick={() => openSendDialog(row)}
                    size="small"
                  >
                    <Send fontSize="small" />
                  </IconButton>
                </Tooltip>
              </>
            )}
            <AuditLogButton resourceId={row.id} />
            {(row.status === "scheduled" || row.status === "sending") && (
              <Tooltip
                title={tEmailCampaigns(
                  `actions.${row.status === "scheduled" ? "unschedule" : "stop"}.title`,
                )}
              >
                <IconButton
                  color="error"
                  onClick={() =>
                    openConfirmDialog(
                      row.status === "scheduled" ? "unschedule" : "stop",
                      row,
                    )
                  }
                  size="small"
                >
                  <Cancel fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {row.status === "draft" && (
              <Tooltip title={tEmailCampaigns("actions.delete.title")}>
                <IconButton
                  color="error"
                  onClick={() => openConfirmDialog("delete", row)}
                  size="small"
                >
                  <Delete fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </ActionsStack>
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "subject",
        headerName: tEmailCampaigns("subject.label"),
        valueGetter: (value: EmailCampaign["subject"]) =>
          localize(value, locale),
      },
      {
        field: "status",
        headerName: tEmailCampaigns("status.label"),
        renderCell: ({ row }: GridRenderCellParams<EmailCampaign>) => (
          <Chip
            color={STATUS_COLORS[row.status]}
            label={tEmailCampaigns(`status.${row.status}`)}
            size="small"
          />
        ),
        valueGetter: (value: EmailCampaignStatus) =>
          tEmailCampaigns(`status.${value}`),
      },
      {
        field: "deliveries",
        headerName: tEmailCampaigns("deliveries.label"),
        renderCell: renderEmptyableCell,
        valueGetter: ({
          failed,
          sent,
          skipped,
          total,
        }: EmailCampaign["deliveries"]) =>
          total
            ? tEmailCampaigns("deliveries.progress", {
                failed,
                sent,
                skipped,
                total,
              })
            : "",
      },
      ...(["scheduledAt", "endedAt"] as const).map((field) => ({
        field,
        headerName: tEmailCampaigns(field),
        renderCell: renderEmptyableCell,
        type: "dateTime" as const,
        valueFormatter: (value: Date | null) =>
          value ? format.dateTime(value, "short") : "",
        valueGetter: (value: string | null) => (value ? new Date(value) : null),
      })),
      {
        field: "createdByName",
        headerName: tEmailCampaigns("createdBy"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "updatedAt",
        headerName: tEmailCampaigns("updatedAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
    ],
    [
      format,
      locale,
      openConfirmDialog,
      openEditDialog,
      openPreviewDialog,
      openSendDialog,
      tEmailCampaigns,
    ],
  );

  return (
    <>
      <ToolbarStack direction="row">
        <Button
          onClick={() => openEditDialog(null)}
          size="small"
          startIcon={<Add />}
          variant="contained"
        >
          {tEmailCampaigns("actions.create.title")}
        </Button>
        <Typography color="textSecondary" variant="body2">
          {tEmailCampaigns("description", {
            dailyLimit: audience.dailyLimit,
            recipients: audience.recipients,
          })}
        </Typography>
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        loading={isValidating}
        rows={rows}
      />
    </>
  );
};

export default EmailCampaigns;
