"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import ResultsLinkDialog from "./ResultsLinkDialog";

import CouponDialog from "@/app/[locale]/(app)/(dashboard)/coupons/CouponDialog";

import DataGrid from "@/components/DataGrid";
import DetailsCard from "@/components/DetailsCard";
import EmptyCell from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";

import { useFormatCommission } from "@/hooks/useFormatCommission";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import {
  Add,
  Block,
  CardGiftcard,
  CheckCircleOutlined,
  Delete,
  Edit,
  History,
  Link as LinkIcon,
  ManageSearch,
} from "@mui/icons-material";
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

import type { OrganizationResponse } from "@/types/organizations";
import type { Partner, PartnerCode } from "@/types/partners";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getOrganizationLabel } from "@/utils/organizations";
import { storefrontHref } from "@/utils/storefront";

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

interface PartnerCodesProps {
  organizations: OrganizationResponse[];
  partner: Partner;
}

const PartnerCodes = ({
  organizations,
  partner: initialPartner,
}: PartnerCodesProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatCommission = useFormatCommission();
  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const apiRef = useGridApiRef();

  const tAudit = useTranslations("audit");
  const tCommon = useTranslations("common");
  const tCoupons = useTranslations("coupons");
  const tPartners = useTranslations("partners");

  const partnerPath = `/api/partners/${initialPartner.id}`;

  const {
    data: {
      codes,
      commissionPlan,
      contact,
      id: partnerId,
      name,
      note,
      resultsTokenCreatedAt,
    } = initialPartner,
    isValidating,
    mutate,
  } = useSWR<Partner>(partnerPath, fetcher, {
    fallbackData: initialPartner,
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
  });

  const openDialog = useCallback(
    (code: PartnerCode | null, isTreat = code?.isTreat ?? false) => {
      setDialog({
        content: (
          <CouponDialog
            coupon={code}
            isTreat={isTreat}
            mutate={mutate}
            organizations={organizations}
            partnerId={partnerId}
          />
        ),
        formId: "coupon-form",
        open: true,
        title: tPartners(
          `codes.actions.${code ? "update" : isTreat ? "createTreat" : "create"}.title`,
        ),
      });
    },
    [mutate, organizations, partnerId, setDialog, tPartners],
  );

  const copyLink = useCallback(
    async (code: string) => {
      try {
        await navigator.clipboard.writeText(
          storefrontHref(locale, getHref("/vouchers/claim", { code })),
        );
        enqueueSnackbar(tPartners("codes.copiedLink"), { variant: "success" });
      } catch {
        enqueueSnackbar(tCommon("copyFailed"), { variant: "error" });
      }
    },
    [locale, tCommon, tPartners],
  );

  const confirmAction = useCallback(
    (
      action: "delete" | "disable" | "enable",
      { code, id }: PartnerCode,
      init: RequestInit,
    ) => {
      setDialog({
        content: (
          <DialogContentText>
            {tPartners.rich(`codes.actions.${action}.confirm`, {
              bold: (chunks) => <strong>{chunks}</strong>,
              code,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`${partnerPath}/codes/${id}`, init);

            enqueueSnackbar(
              tPartners(`codes.actions.${action}.success`, { code }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tPartners(`codes.actions.${action}.title`),
      });
    },
    [mutate, partnerPath, setDialog, tPartners],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tPartners("actions"),
        renderCell: ({ row }: GridRenderCellParams<PartnerCode>) => {
          const toggle = row.disabledAt ? "enable" : "disable";

          return (
            <ActionsStack direction="row">
              <Tooltip title={tPartners("codes.actions.update.title")}>
                <IconButton onClick={() => openDialog(row)} size="small">
                  <Edit fontSize="small" />
                </IconButton>
              </Tooltip>
              {!row.disabledAt && (
                <Tooltip title={tPartners("codes.copyLink")}>
                  <IconButton onClick={() => copyLink(row.code)} size="small">
                    <LinkIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              <Tooltip title={tPartners(`codes.actions.${toggle}.title`)}>
                <IconButton
                  onClick={() =>
                    confirmAction(toggle, row, {
                      body: JSON.stringify({ isDisabled: !row.disabledAt }),
                      headers: { "Content-Type": "application/json" },
                      method: "PATCH",
                    })
                  }
                  size="small"
                >
                  {row.disabledAt ? (
                    <CheckCircleOutlined fontSize="small" />
                  ) : (
                    <Block fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>
              <Tooltip title={tCoupons("recipients.label")}>
                <IconButton
                  href={getHref(`/coupons/${row.id}`, DEFAULT_PAGINATION_QUERY)}
                  size="small"
                >
                  <ManageSearch fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title={tAudit("title")}>
                <IconButton
                  href={getHref(
                    `/coupons/${row.id}/audit-logs`,
                    DEFAULT_PAGINATION_QUERY,
                  )}
                  size="small"
                >
                  <History fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title={tPartners("codes.actions.delete.title")}>
                <IconButton
                  color="error"
                  onClick={() =>
                    confirmAction("delete", row, { method: "DELETE" })
                  }
                  size="small"
                >
                  <Delete fontSize="small" />
                </IconButton>
              </Tooltip>
            </ActionsStack>
          );
        },
        resizable: false,
        sortable: false,
      },
      { field: "code", headerName: tPartners("codes.label") },
      {
        field: "isTreat",
        headerName: tPartners("codes.type.label"),
        valueGetter: (value: boolean) =>
          tPartners(`codes.type.${value ? "treat" : "code"}`),
      },
      {
        field: "disabledAt",
        headerName: tPartners("codes.status.label"),
        renderCell: ({
          row: { disabledAt },
          value,
        }: GridRenderCellParams<PartnerCode, string>) => (
          <Chip
            color={disabledAt ? "default" : "success"}
            label={value}
            size="small"
            variant="outlined"
          />
        ),
        valueGetter: (value: string | null) =>
          tPartners(`codes.status.${value ? "disabled" : "active"}`),
      },
      {
        field: "discountValue",
        headerName: tPartners("codes.discount"),
        valueGetter: (
          value: string,
          { discountCurrency, discountType }: PartnerCode,
        ) =>
          discountType === "percentage"
            ? `${format.number(Number(value))}%`
            : formatMoney(Number(value), discountCurrency),
      },
      {
        field: "newCustomerOnly",
        headerName: tCoupons("newCustomerOnly.label"),
        type: "boolean",
      },
      {
        field: "applicableOrganizationIds",
        headerName: tCoupons("organizationScope.label"),
        valueGetter: (value: PartnerCode["applicableOrganizationIds"]) =>
          value?.length
            ? format.list(
                organizations
                  .filter(({ id }) => value.includes(id))
                  .map((organization) =>
                    getOrganizationLabel(tCommon, organization),
                  ),
              )
            : tCoupons("organizationScope.all"),
      },
      {
        field: "usedCount",
        headerName: tCoupons("usage"),
        type: "number",
      },
      {
        field: "totalLimit",
        headerName: tCoupons("totalLimit.label"),
        valueGetter: (value: number | null) =>
          value === null ? tCoupons("unlimited") : format.number(value),
      },
      {
        field: "validThrough",
        headerName: tCoupons("validUntil.label"),
        valueGetter: (value: string | null) =>
          value
            ? format.dateTime(new Date(value), "short")
            : tCoupons("unlimited"),
      },
      {
        field: "createdAt",
        headerName: tPartners("createdAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
    ],
    [
      confirmAction,
      copyLink,
      format,
      formatMoney,
      openDialog,
      organizations,
      tAudit,
      tCommon,
      tCoupons,
      tPartners,
    ],
  );

  const { commissionValue, newCustomerCommissionValue } = commissionPlan;

  return (
    <>
      <DetailsCard
        items={[
          { key: "name", label: tPartners("name.label"), value: name },
          {
            key: "commissionPlan",
            label: tPartners("list.commissionPlan.label"),
            value: `${commissionPlan.name} (${formatCommission(commissionPlan, commissionValue)})`,
          },
          {
            key: "newCustomerCommissionValue",
            label: tPartners("plans.newCustomerCommissionValue.label"),
            value:
              newCustomerCommissionValue === null
                ? tPartners("plans.newCustomerCommissionValue.same")
                : formatCommission(commissionPlan, newCustomerCommissionValue),
          },
          {
            key: "contact",
            label: tPartners("list.contact.label"),
            value: contact || <EmptyCell />,
          },
          {
            key: "note",
            label: tPartners("list.note.label"),
            value: note || <EmptyCell />,
          },
        ]}
      />
      <ToolbarStack direction="row">
        <Button
          onClick={() => openDialog(null)}
          size="small"
          startIcon={<Add />}
          variant="contained"
        >
          {tPartners("codes.actions.create.title")}
        </Button>
        <Button
          onClick={() => openDialog(null, true)}
          size="small"
          startIcon={<CardGiftcard />}
          variant="outlined"
        >
          {tPartners("codes.actions.createTreat.title")}
        </Button>
        <Button
          onClick={() =>
            setDialog({
              content: (
                <ResultsLinkDialog
                  mutate={mutate}
                  partner={{ id: partnerId, resultsTokenCreatedAt }}
                />
              ),
              open: true,
              showConfirm: false,
              title: tCommon("titleWithTarget", {
                target: name,
                title: tPartners("resultsLink.label"),
              }),
            })
          }
          size="small"
          startIcon={<LinkIcon />}
          variant="outlined"
        >
          {tPartners("resultsLink.label")}
        </Button>
        <Typography color="textSecondary" variant="body2">
          {tPartners("codes.description")}
        </Typography>
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        loading={isValidating}
        rows={codes}
      />
    </>
  );
};

export default PartnerCodes;
