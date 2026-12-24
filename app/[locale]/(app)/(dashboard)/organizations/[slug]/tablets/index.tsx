"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import CreateTabletDialog from "./CreateTabletDialog";
import TabletLinkCard from "./TabletLinkCard";

import DataGrid from "@/components/DataGrid";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { usePathname, useRouter } from "@/i18n/navigation";

import { LinkOff, TabletMac } from "@mui/icons-material";
import {
  Alert,
  Button,
  Chip,
  DialogContentText,
  IconButton,
  Stack,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { tabletPurposeValues } from "@/types/api";
import type { Tablet } from "@/types/organizations";

import { fetcher } from "@/utils/fetcher";

const CLAIM_POLL_MS = 3000;
const CLAIM_WINDOW_MS = 2 * 60 * 1000;

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface OrganizationsSlugTabletsProps {
  closed: boolean;
  code?: string;
  organizationName: string;
  organizationSlug: string;
  rows: Tablet[];
}

const OrganizationsSlugTablets = ({
  closed,
  code,
  organizationName,
  organizationSlug,
  rows: initialRows,
}: OrganizationsSlugTabletsProps) => {
  const apiRef = useGridApiRef();

  const pathname = usePathname();
  const router = useRouter();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tTablets = useTranslations("organizations.tablets");

  const tabletsUrl = `/api/organizations/${organizationSlug}/tablets`;

  const {
    data: rows = [],
    isValidating,
    mutate,
  } = useSWR<Tablet[]>(tabletsUrl, {
    fallbackData: initialRows,
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
    refreshInterval: (latest) =>
      latest?.some(
        ({ claimed, createdAt }) =>
          !claimed &&
          Date.now() - new Date(createdAt).getTime() < CLAIM_WINDOW_MS,
      )
        ? CLAIM_POLL_MS
        : 0,
  });

  const handleCreate = useCallback(
    (pairingCode?: string) =>
      setDialog({
        content: (
          <CreateTabletDialog
            code={pairingCode}
            onCreated={() => {
              mutate();

              if (code) router.replace(pathname);
            }}
            tabletsUrl={tabletsUrl}
          />
        ),
        formId: "create-tablet-form",
        open: true,
        title: tTablets("actions.create.title"),
      }),
    [code, mutate, pathname, router, setDialog, tTablets, tabletsUrl],
  );

  const handleRevoke = useCallback(
    (tablet: Tablet) =>
      setDialog({
        content: (
          <DialogContentText>
            {tTablets.rich("actions.revoke.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name: tablet.name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`${tabletsUrl}/${tablet.id}`, { method: "DELETE" });

            enqueueSnackbar(
              tTablets("actions.revoke.success", { name: tablet.name }),
              { variant: "success" },
            );
          } finally {
            await mutate();
          }
        },
        open: true,
        title: tTablets("actions.revoke.title"),
      }),
    [mutate, setDialog, tTablets, tabletsUrl],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tTablets("actions.label"),
        renderCell: ({ row }: GridRenderCellParams<Tablet>) => (
          <ActionsStack direction="row">
            <Tooltip title={tTablets("actions.revoke.title")}>
              <span>
                <IconButton
                  aria-label={tTablets("actions.revoke.title")}
                  color="error"
                  disabled={closed}
                  onClick={() => handleRevoke(row)}
                  size="small"
                >
                  <LinkOff fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </ActionsStack>
        ),
        resizable: false,
        sortable: false,
      },
      { field: "name", headerName: tTablets("name.label") },
      {
        field: "purpose",
        headerName: tTablets("purpose.label"),
        type: "singleSelect",
        valueOptions: tabletPurposeValues.map((value) => ({
          label: tTablets(`purpose.${value}`),
          value,
        })),
      },
      {
        field: "claimed",
        headerName: tTablets("claimed.label"),
        renderCell: ({
          row: { claimed },
          value,
        }: GridRenderCellParams<Tablet>) => (
          <Chip
            color={claimed ? "success" : "warning"}
            label={value}
            size="small"
            variant="outlined"
          />
        ),
        valueGetter: (value: Tablet["claimed"]) =>
          tTablets(value ? "claimed.true" : "claimed.false"),
      },
      {
        field: "lastSeenAt",
        headerName: tTablets("lastSeenAt.label"),
        type: "dateTime",
        valueFormatter: (value: Date | null) =>
          value
            ? format.dateTime(value, "short")
            : tTablets("lastSeenAt.never"),
        valueGetter: (value: Tablet["lastSeenAt"]) => value && new Date(value),
      },
      {
        field: "createdAt",
        headerName: tTablets("createdAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
    ],
    [closed, format, handleRevoke, tTablets],
  );

  return (
    <>
      <ToolbarStack direction="row">
        <Button
          disabled={closed}
          onClick={() => handleCreate()}
          size="small"
          startIcon={<TabletMac />}
          variant="contained"
        >
          {tTablets("actions.create.title")}
        </Button>
      </ToolbarStack>
      {code ? (
        <Alert
          action={
            <Button
              color="inherit"
              disabled={closed}
              onClick={() => handleCreate(code)}
              size="small"
            >
              {tTablets("pairing.action")}
            </Button>
          }
          severity="info"
        >
          {tTablets("pairing.message", { code, name: organizationName })}
        </Alert>
      ) : (
        <Alert severity="info">{tTablets("hint")}</Alert>
      )}
      <TabletLinkCard />
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        loading={isValidating}
        onPaginationModelChange={() =>
          apiRef.current?.autosizeColumns(autosizeOptions)
        }
        rows={rows}
      />
    </>
  );
};

export default OrganizationsSlugTablets;
