"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PromotionDialog, { PROMOTION_FORM_ID } from "./PromotionDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Add, Delete, Edit } from "@mui/icons-material";
import {
  Button,
  Chip,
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

import type { Organization, OrganizationResponse } from "@/types/organizations";
import type { Promotion, PromotionListResponse } from "@/types/promotions";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";
import { formatOpeningHoursForDisplay } from "@/utils/openingHours";
import { getOrganizationLabel } from "@/utils/organizations";
import { getPromotionsPath } from "@/utils/promotions";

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

interface PromotionsProps {
  organization?: Organization;
  organizations: OrganizationResponse[];
  promotions: PromotionListResponse;
}

const Promotions = ({
  organization,
  organizations,
  promotions,
}: PromotionsProps) => {
  const canManage = !organization;

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const apiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tPromotions = useTranslations("promotions");

  const {
    data: { data: rows } = promotions,
    isValidating,
    mutate,
  } = useSWR<PromotionListResponse>(
    getPromotionsPath(organization?.slug),
    fetcher,
    {
      fallbackData: promotions,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const openDialog = useCallback(
    (promotion: Promotion | null) => {
      setDialog({
        content: (
          <PromotionDialog
            mutate={mutate}
            organizations={organizations}
            promotion={promotion}
          />
        ),
        formId: PROMOTION_FORM_ID,
        open: true,
        title: tPromotions(`actions.${promotion ? "update" : "create"}.title`),
      });
    },
    [mutate, organizations, setDialog, tPromotions],
  );

  const handleDelete = useCallback(
    ({ id, name: promotionName }: Promotion) => {
      const name = localize(promotionName, locale);

      setDialog({
        content: (
          <DialogContentText>
            {tPromotions.rich("actions.delete.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`/api/promotions/${id}`, { method: "DELETE" });

            enqueueSnackbar(tPromotions("actions.delete.success", { name }), {
              variant: "success",
            });
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tPromotions("actions.delete.title"),
      });
    },
    [locale, mutate, setDialog, tPromotions],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(canManage
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tPromotions("actions.label"),
              renderCell: ({ row }: GridRenderCellParams<Promotion>) => (
                <ActionsStack direction="row">
                  <Tooltip title={tPromotions("actions.update.title")}>
                    <IconButton onClick={() => openDialog(row)} size="small">
                      <Edit fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <AuditLogButton resourceId={row.id} />
                  <Tooltip title={tPromotions("actions.delete.title")}>
                    <IconButton
                      color="error"
                      onClick={() => handleDelete(row)}
                      size="small"
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </ActionsStack>
              ),
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      {
        field: "name",
        headerName: tPromotions("name.label"),
        valueGetter: (value: Promotion["name"]) => localize(value, locale),
      },
      {
        field: "discountValue",
        headerName: tPromotions("discount"),
        valueGetter: (value: string, { discountType }: Promotion) =>
          discountType === "percentage"
            ? `-${format.number(Number(value) / 100, { maximumFractionDigits: 2, style: "percent" })}`
            : `-${formatMoney(Number(value), null)}`,
      },
      {
        field: "isMemberOnly",
        headerName: tPromotions("audience.label"),
        valueGetter: (value: boolean) =>
          tPromotions(value ? "audience.members" : "audience.everyone"),
      },
      {
        field: "availableHours",
        headerName: tPromotions("availableHours.label"),
        valueGetter: (value: string | null) =>
          value
            ? formatOpeningHoursForDisplay(value, {
                formatDay: (day) => tCommon(`location.openingHours.${day}`),
                formatNextDayTime: (time) =>
                  tCommon("location.openingHours.nextDayTime", { time }),
                allDayLabel: tCommon("location.openingHours.allDay"),
                rangeSeparator: tCommon("location.openingHours.rangeSeparator"),
                delimiter: tCommon("delimiter"),
              }).join(tCommon("delimiter"))
            : tPromotions("availableHours.anytime"),
      },
      ...(["catalogSections", "catalogItems"] as const).map((field) => ({
        field,
        headerName: tPromotions(
          field === "catalogSections"
            ? "catalogSectionIds.label"
            : "catalogItemIds.label",
        ),
        renderCell: renderEmptyableCell,
        valueGetter: (targets: Promotion["catalogItems"]) =>
          targets
            .map(({ id, name }) =>
              name
                ? localize(name, locale)
                : tPromotions("targets.notInCatalog", { name: id }),
            )
            .join(tCommon("delimiter")),
      })),
      {
        field: "applicableOrganizationIds",
        headerName: tPromotions("organizations.label"),
        valueGetter: (value: Promotion["applicableOrganizationIds"]) =>
          !value
            ? tPromotions("organizations.all")
            : canManage
              ? organizations
                  .filter(({ id }) => value.includes(id))
                  .map((store) => getOrganizationLabel(tCommon, store))
                  .join(tCommon("delimiter"))
              : tPromotions(
                  value.length > 1
                    ? "organizations.shared"
                    : "organizations.exclusive",
                ),
      },
      ...(["validFrom", "validThrough"] as const).map((field) => ({
        field,
        headerName: tPromotions(`${field}.label`),
        renderCell: renderEmptyableCell,
        type: "dateTime" as const,
        valueFormatter: (value: Date | null) =>
          value ? format.dateTime(value, "short") : "",
        valueGetter: (value: string | null) => (value ? new Date(value) : null),
      })),
      {
        field: "isActive",
        headerName: tPromotions("isActive.label"),
        renderCell: ({ value }: GridRenderCellParams<Promotion>) => (
          <Chip
            color={value ? "success" : "default"}
            label={tPromotions(value ? "isActive.active" : "isActive.inactive")}
            size="small"
            variant="outlined"
          />
        ),
        type: "boolean",
      },
      {
        field: "updatedAt",
        headerName: tPromotions("updatedAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
    ],
    [
      canManage,
      format,
      formatMoney,
      handleDelete,
      locale,
      openDialog,
      organizations,
      tCommon,
      tPromotions,
    ],
  );

  return (
    <>
      <ToolbarStack direction="row">
        {canManage && (
          <Button
            onClick={() => openDialog(null)}
            size="small"
            startIcon={<Add />}
            variant="contained"
          >
            {tPromotions("actions.create.title")}
          </Button>
        )}
        <Typography color="textSecondary" variant="body2">
          {tPromotions(canManage ? "description" : "readOnlyDescription")}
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

export default Promotions;
