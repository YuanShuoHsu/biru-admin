"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { History } from "@mui/icons-material";
import {
  Chip,
  DialogContentText,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  type GridColDef,
  type GridRenderCellParams,
  useGridApiRef,
} from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { CustomerMilestoneRecord } from "@/types/reports";

import { fetcher } from "@/utils/fetcher";

interface CustomerMilestonesProps {
  rows: CustomerMilestoneRecord[];
  url: string;
}

const CustomerMilestones = ({
  rows: initialRows,
  url,
}: CustomerMilestonesProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const apiRef = useGridApiRef();

  const tOrders = useTranslations("orders");
  const tReports = useTranslations("reports");

  const { data: rows = initialRows, isValidating } = useSWR<
    CustomerMilestoneRecord[]
  >(url, fetcher, {
    fallbackData: initialRows,
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
  });

  const handleViewOrderChanges = useCallback(
    ({ orderChanges, orderNumber }: CustomerMilestoneRecord) => {
      setDialog({
        content: orderChanges.length ? (
          <List disablePadding>
            {orderChanges.map(
              ({ actorEmail, actorName, after, before, createdAt }) => (
                <ListItem disableGutters key={`${createdAt}:${after}`}>
                  <ListItemText
                    primary={[before, after]
                      .flatMap((status) =>
                        status ? tOrders(`status.${status}`) : [],
                      )
                      .join(" → ")}
                    secondary={`${format.dateTime(new Date(createdAt), "short")} · ${actorName} (${actorEmail})`}
                  />
                </ListItem>
              ),
            )}
          </List>
        ) : (
          <DialogContentText>
            {tReports("customerMilestones.orderChanges.empty")}
          </DialogContentText>
        ),
        open: true,
        showConfirm: false,
        title: tReports("customerMilestones.orderChanges.title", {
          orderNumber,
        }),
      });
    },
    [format, setDialog, tOrders, tReports],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tReports("customerMilestones.actions"),
        renderCell: ({
          row,
        }: GridRenderCellParams<CustomerMilestoneRecord>) => (
          <Tooltip title={tReports("customerMilestones.orderChanges.view")}>
            <IconButton
              onClick={() => handleViewOrderChanges(row)}
              size="small"
            >
              <History fontSize="small" />
            </IconButton>
          </Tooltip>
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "reachedAt",
        headerName: tReports("customerMilestones.reachedAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
      {
        field: "scope",
        headerName: tReports("customers.scope.label"),
        valueGetter: (
          _: unknown,
          { organizationName, scope }: CustomerMilestoneRecord,
        ) =>
          scope === "brand"
            ? tReports("customers.scope.brand")
            : organizationName,
      },
      {
        field: "serial",
        headerName: tReports("customers.serial"),
        type: "number",
      },
      ...(["userName", "userEmail"] as const).map((field) => ({
        field,
        headerName: tReports(
          `customers.${field === "userName" ? "name" : "email"}`,
        ),
        renderCell: renderEmptyableCell,
      })),
      {
        field: "organizationName",
        headerName: tReports("customerMilestones.organizationName"),
      },
      { field: "orderNumber", headerName: tOrders("orderNumber") },
      {
        field: "revokedAt",
        headerName: tReports("customerMilestones.state.label"),
        renderCell: ({
          formattedValue,
          row: { revokedAt },
        }: GridRenderCellParams<CustomerMilestoneRecord>) => (
          <Chip
            color={revokedAt ? "default" : "success"}
            label={formattedValue}
            size="small"
            variant="outlined"
          />
        ),
        valueGetter: (value: string | null) =>
          value
            ? tReports("customerMilestones.state.revoked", {
                date: format.dateTime(new Date(value), "short"),
              })
            : tReports("customerMilestones.state.held"),
      },
      {
        field: "reward",
        headerName: tReports("customerMilestones.reward.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (value: CustomerMilestoneRecord["reward"]) => {
          if (!value) return null;

          const reward =
            value.couponCode ??
            tReports("customerRewards.points.value", {
              points: value.points ?? 0,
            });
          if (value.revokedAt)
            return tReports("customerMilestones.reward.revoked", { reward });

          return value.issuedAt
            ? reward
            : tReports("customerMilestones.reward.pending", { reward });
        },
      },
    ],
    [format, handleViewOrderChanges, tOrders, tReports],
  );

  return (
    <>
      <Typography color="textSecondary" variant="body2">
        {tReports("customerMilestones.note")}
      </Typography>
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

export default CustomerMilestones;
