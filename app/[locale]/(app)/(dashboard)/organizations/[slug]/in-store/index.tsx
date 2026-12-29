"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { QRCodeCanvas } from "qrcode.react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import useSWR, { useSWRConfig } from "swr";

import {
  type KitchenStationForm,
  useKitchenStationFormSchema,
} from "./definitions";
import OrderLabelPreview from "./OrderLabelPreview";
import RenameKitchenStationDialog from "./RenameKitchenStationDialog";
import UpdateOrderLabelDialog, {
  UPDATE_ORDER_LABEL_FORM_ID,
} from "./UpdateOrderLabelDialog";
import UpdateWifiDialog from "./UpdateWifiDialog";

import CopyField from "@/components/CopyField";
import ErrorAlert from "@/components/ErrorAlert";
import FormBox from "@/components/FormBox";
import { StyledCardContent } from "@/components/FormCard";
import QrCardPrintButton from "@/components/QrCardPrintButton";

import { zodResolver } from "@hookform/resolvers/zod";

import { API_ORDER_MODE, ORDER_MODE } from "@/constants/orderMode";
import { PRINTER_STATUS_REFRESH_MS } from "@/constants/orders";

import { Download, PictureAsPdf } from "@mui/icons-material";
import {
  Alert,
  Button,
  Card,
  Chip,
  DialogContentText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CreateKitchenStationDto,
  DineInTableTokenResponse,
  KitchenStation,
  OrderModeTokenResponse,
  OrderQrSecretResponse,
} from "@/types/orders";
import type {
  DiningTablesResponse,
  InvoicePrinterSetting,
  OrderLabelSetting,
  OrganizationResponse,
  OrganizationWifi,
  PrinterCredentials,
} from "@/types/organizations";
import type { WaitlistQrTokenResponse } from "@/types/waitlist";

import { fetchFile, getExportFileName, saveFile } from "@/utils/dataGrid";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const QR_CODE_DISPLAY_SIZE = 240;
const QR_CODE_DOWNLOAD_SIZE = 1024;

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const UrlTypography = styled(Typography)({
  wordBreak: "break-all",
});

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const AddPrinterForm = styled(FormBox)(({ theme }) => ({
  alignItems: "flex-start",
  flexDirection: "row",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const KitchenStationStack = styled(ActionsStack)({
  alignItems: "center",
});

const CardsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

interface OrderQrCodeProps {
  fileName: string;
  orderUrl: string;
  organizationSlug: string;
  printPath: string;
}

const OrderQrCode = ({
  fileName,
  orderUrl,
  organizationSlug,
  printPath,
}: OrderQrCodeProps) => {
  const qrCodeRef = useRef<HTMLCanvasElement>(null);

  const tOrganizations = useTranslations("organizations");

  const handleDownload = () => {
    const link = document.createElement("a");
    link.download = fileName;
    link.href = qrCodeRef.current?.toDataURL("image/png") || "";
    link.click();
  };

  return (
    <>
      <QRCodeCanvas
        marginSize={2}
        ref={qrCodeRef}
        size={QR_CODE_DOWNLOAD_SIZE}
        style={{
          height: QR_CODE_DISPLAY_SIZE,
          width: QR_CODE_DISPLAY_SIZE,
        }}
        value={orderUrl}
      />
      <UrlTypography variant="body2">{orderUrl}</UrlTypography>
      <ActionsStack direction="row">
        <Button
          onClick={handleDownload}
          startIcon={<Download />}
          variant="outlined"
        >
          {tOrganizations("inStore.download")}
        </Button>
        <QrCardPrintButton
          label={tOrganizations("inStore.print.slip")}
          organizationSlug={organizationSlug}
          path={printPath}
        />
      </ActionsStack>
    </>
  );
};

interface DineInQrCodeCardProps {
  organizationSlug: string;
}

const DineInQrCodeCard = ({ organizationSlug }: DineInQrCodeCardProps) => {
  const [selectedTableNumber, setSelectedTableNumber] = useState("");

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const {
    data: diningTables,
    error: diningTablesError,
    mutate: mutateDiningTables,
  } = useSWR<DiningTablesResponse>(
    `/api/organizations/${organizationSlug}/dining-tables`,
  );
  const tables = diningTables?.tables ?? [];
  const tableNumber = tables.some(
    ({ tableNumber }) => String(tableNumber) === selectedTableNumber,
  )
    ? selectedTableNumber
    : "";

  const { data, error, mutate } = useSWR<DineInTableTokenResponse>(
    tableNumber
      ? `/api/organizations/${organizationSlug}/dine-in-tables/${tableNumber}/token`
      : null,
  );

  const orderUrl =
    data &&
    `${process.env.NEXT_PUBLIC_NEXT_URL}/order/${ORDER_MODE.DineIn}/${organizationSlug}?${new URLSearchParams({ tableNumber, tableToken: data.token })}`;

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tOrganizations("inStore.dineIn.label")}
        </BoldTypography>
        {!diningTables && diningTablesError && (
          <ErrorAlert onRetry={() => mutateDiningTables()} />
        )}
        {tables.length > 0 && (
          <Typography variant="body2">
            {tOrganizations("inStore.dineIn.tableCount.label")}
            {tCommon("colon")}
            {tOrganizations("inStore.dineIn.tableCount.value", {
              count: tables.length,
            })}
          </Typography>
        )}
        {diningTables && !tables.length && (
          <Alert severity="info">
            {tOrganizations("inStore.dineIn.tableCount.notSet")}
          </Alert>
        )}
        <ActionsStack direction="row">
          <Button
            href={`/organizations/${organizationSlug}/dining-tables`}
            variant="outlined"
          >
            {tOrganizations("inStore.dineIn.manageTables")}
          </Button>
          {tables.length > 0 && (
            <QrCardPrintButton
              confirmMessage={tOrganizations("inStore.print.allTablesConfirm", {
                count: tables.length,
              })}
              label={tOrganizations("inStore.print.allTables")}
              organizationSlug={organizationSlug}
              path="dine-in-tables/print"
            />
          )}
        </ActionsStack>
        {tables.length > 0 && (
          <TextField
            helperText={tOrganizations("inStore.dineIn.tableNumber.helperText")}
            label={tOrganizations("inStore.dineIn.tableNumber.label")}
            onChange={(event) => setSelectedTableNumber(event.target.value)}
            select
            value={tableNumber}
          >
            {tables.map(({ id, tableNumber }) => (
              <MenuItem key={id} value={String(tableNumber)}>
                {tOrganizations("diningTables.table", { number: tableNumber })}
              </MenuItem>
            ))}
          </TextField>
        )}
        {!data && error && <ErrorAlert onRetry={() => mutate()} />}
        {orderUrl && (
          <OrderQrCode
            fileName={`table-${tableNumber}-${organizationSlug}.png`}
            orderUrl={orderUrl}
            organizationSlug={organizationSlug}
            printPath={`dine-in-tables/print?${new URLSearchParams({ tableNumber })}`}
          />
        )}
      </StyledCardContent>
    </Card>
  );
};

interface OrderModeQrCodeCardProps {
  label: string;
  mode: typeof ORDER_MODE.Counter | typeof ORDER_MODE.DriveThru;
  organizationSlug: string;
}

const OrderModeQrCodeCard = ({
  label,
  mode,
  organizationSlug,
}: OrderModeQrCodeCardProps) => {
  const apiMode = API_ORDER_MODE[mode];

  const { data, error, mutate } = useSWR<OrderModeTokenResponse>(
    `/api/organizations/${organizationSlug}/order-modes/${apiMode}/token`,
  );

  const orderUrl =
    data &&
    `${process.env.NEXT_PUBLIC_NEXT_URL}/order/${mode}/${organizationSlug}?${new URLSearchParams({ modeToken: data.token })}`;

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {label}
        </BoldTypography>
        {!data && error && <ErrorAlert onRetry={() => mutate()} />}
        {orderUrl && (
          <OrderQrCode
            fileName={`${mode}-${organizationSlug}.png`}
            orderUrl={orderUrl}
            organizationSlug={organizationSlug}
            printPath={`order-modes/${apiMode}/print`}
          />
        )}
      </StyledCardContent>
    </Card>
  );
};

interface WaitlistQrCodeCardProps {
  organizationSlug: string;
}

const WaitlistQrCodeCard = ({ organizationSlug }: WaitlistQrCodeCardProps) => {
  const tOrganizations = useTranslations("organizations");

  const { data, error, mutate } = useSWR<WaitlistQrTokenResponse>(
    `/api/organizations/${organizationSlug}/waitlist/qr-token`,
  );

  const waitlistUrl =
    data &&
    `${process.env.NEXT_PUBLIC_NEXT_URL}/api/organizations/${organizationSlug}/waitlist/qr?${new URLSearchParams({ token: data.token })}`;

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tOrganizations("inStore.waitlist.label")}
        </BoldTypography>
        {!data && error && <ErrorAlert onRetry={() => mutate()} />}
        {waitlistUrl && (
          <OrderQrCode
            fileName={`waitlist-${organizationSlug}.png`}
            orderUrl={waitlistUrl}
            organizationSlug={organizationSlug}
            printPath="waitlist/qr-print"
          />
        )}
      </StyledCardContent>
    </Card>
  );
};

interface WifiCardProps {
  closed: boolean;
  organizationSlug: string;
}

const WifiCard = ({ closed, organizationSlug }: WifiCardProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const wifiUrl = `/api/organizations/${organizationSlug}/wifi`;

  const { data, error, mutate } = useSWR<OrganizationWifi>(wifiUrl);

  const handleUpdate = (wifi: OrganizationWifi) =>
    setDialog({
      content: (
        <UpdateWifiDialog
          onUpdated={(updated) => mutate(updated, { revalidate: false })}
          wifi={wifi}
          wifiUrl={wifiUrl}
        />
      ),
      formId: "update-wifi-form",
      open: true,
      title: tOrganizations("inStore.wifi.update"),
    });

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tOrganizations("inStore.wifi.label")}
        </BoldTypography>
        <Typography variant="body2">
          {tOrganizations("inStore.wifi.description")}
        </Typography>
        {!data && error && <ErrorAlert onRetry={() => mutate()} />}
        {data && (
          <>
            {data.ssid ? (
              <Stack>
                <UrlTypography variant="body2">
                  {tOrganizations("inStore.wifi.ssid.label")}
                  {tCommon("colon")}
                  {data.ssid}
                </UrlTypography>
                {data.password && (
                  <UrlTypography variant="body2">
                    {tOrganizations("inStore.wifi.password.label")}
                    {tCommon("colon")}
                    {data.password}
                  </UrlTypography>
                )}
              </Stack>
            ) : (
              <Alert severity="info">
                {tOrganizations("inStore.wifi.notSet")}
              </Alert>
            )}
            <ActionsStack direction="row">
              <Button
                disabled={closed}
                onClick={() => handleUpdate(data)}
                variant="outlined"
              >
                {tOrganizations("inStore.wifi.update")}
              </Button>
            </ActionsStack>
          </>
        )}
      </StyledCardContent>
    </Card>
  );
};

interface DiningRulesCardProps {
  organization: OrganizationResponse;
}

const DiningRulesCard = ({ organization }: DiningRulesCardProps) => {
  const [loadingPdf, setLoadingPdf] = useState(false);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const handleDownloadPdf = async () => {
    try {
      setLoadingPdf(true);

      const url = URL.createObjectURL(
        await fetchFile(
          `/api/organizations/${organization.id}/dining-rules/pdf`,
          { fallbackMessage: tCommon("error.title"), locale },
        ),
      );

      saveFile(
        url,
        `${getExportFileName(
          organization.name,
          tOrganizations("inStore.diningRules.fileName"),
        )}.pdf`,
      );
      URL.revokeObjectURL(url);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setLoadingPdf(false);
    }
  };

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tOrganizations("inStore.diningRules.label")}
        </BoldTypography>
        <Typography variant="body2">
          {tOrganizations("inStore.diningRules.description")}
        </Typography>
        <ActionsStack direction="row">
          <Button
            loading={loadingPdf}
            loadingPosition="start"
            onClick={handleDownloadPdf}
            startIcon={<PictureAsPdf />}
            variant="outlined"
          >
            {tOrganizations("inStore.diningRules.download")}
          </Button>
        </ActionsStack>
      </StyledCardContent>
    </Card>
  );
};

interface OrderQrSecretCardProps {
  closed: boolean;
  organizationSlug: string;
}

const OrderQrSecretCard = ({
  closed,
  organizationSlug,
}: OrderQrSecretCardProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const { mutate: mutateTokens } = useSWRConfig();

  const secretUrl = `/api/organizations/${organizationSlug}/order-qr-secret`;

  const { data, error, mutate } = useSWR<OrderQrSecretResponse>(secretUrl);

  const updateSecret = async (
    action: "restore" | "rotate",
    successMessage: string,
  ) => {
    await mutate(
      fetcher<OrderQrSecretResponse>(`${secretUrl}/${action}`, {
        method: "POST",
      }),
      { revalidate: false },
    );
    await mutateTokens(
      (key) =>
        typeof key === "string" &&
        key.startsWith(`/api/organizations/${organizationSlug}/`) &&
        key.endsWith("token"),
    );
    enqueueSnackbar(successMessage, { variant: "success" });
  };

  const handleRotate = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tOrganizations("inStore.qrSecret.rotateConfirm")}
        </DialogContentText>
      ),
      onConfirm: () =>
        updateSecret(
          "rotate",
          tOrganizations("inStore.qrSecret.rotateSuccess"),
        ),
      open: true,
      title: tOrganizations("inStore.qrSecret.rotate"),
    });

  const handleRestore = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tOrganizations("inStore.qrSecret.restoreConfirm")}
        </DialogContentText>
      ),
      onConfirm: () =>
        updateSecret(
          "restore",
          tOrganizations("inStore.qrSecret.restoreSuccess"),
        ),
      open: true,
      title: tOrganizations("inStore.qrSecret.restore"),
    });

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tOrganizations("inStore.qrSecret.label")}
        </BoldTypography>
        <Typography variant="body2">
          {tOrganizations("inStore.qrSecret.description")}
        </Typography>
        {!data && error && <ErrorAlert onRetry={() => mutate()} />}
        {data && (
          <>
            <Typography color="textSecondary" variant="body2">
              {tOrganizations("inStore.qrSecret.rotatedAt")}
              {tCommon("colon")}
              {data.rotatedAt
                ? format.dateTime(new Date(data.rotatedAt), "short")
                : tOrganizations("inStore.qrSecret.neverRotated")}
            </Typography>
            <ActionsStack direction="row">
              <Button
                color="error"
                disabled={closed}
                onClick={handleRotate}
                variant="outlined"
              >
                {tOrganizations("inStore.qrSecret.rotate")}
              </Button>
              {data.restorable && (
                <Button
                  disabled={closed}
                  onClick={handleRestore}
                  variant="outlined"
                >
                  {tOrganizations("inStore.qrSecret.restore")}
                </Button>
              )}
            </ActionsStack>
          </>
        )}
      </StyledCardContent>
    </Card>
  );
};

interface InvoicePrinterCardProps {
  closed: boolean;
  organizationSlug: string;
}

const InvoicePrinterCard = ({
  closed,
  organizationSlug,
}: InvoicePrinterCardProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const printerUrl = `/api/organizations/${organizationSlug}/invoice-printer`;

  const { data, error, mutate } = useSWR<InvoicePrinterSetting>(printerUrl, {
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
          {tOrganizations("inStore.invoicePrinter.resetConfirm")}
        </DialogContentText>
      ),
      onConfirm: register,
      open: true,
      title: tOrganizations("inStore.invoicePrinter.reset"),
    });

  const handleRemove = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tOrganizations("inStore.invoicePrinter.removeConfirm")}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(printerUrl, { method: "DELETE" });
          setCredentials(null);
          enqueueSnackbar(
            tOrganizations("inStore.invoicePrinter.removeSuccess"),
            {
              variant: "success",
            },
          );
        } finally {
          await mutate();
        }
      },
      open: true,
      title: tOrganizations("inStore.invoicePrinter.remove"),
    });

  const printer = credentials ?? data?.printer;
  const status = data?.printer ?? printer;

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <ActionsStack direction="row">
          <BoldTypography color="textSecondary" variant="subtitle2">
            {tOrganizations("inStore.invoicePrinter.label")}
          </BoldTypography>
          {status && (
            <Chip
              color={status.online ? "success" : "error"}
              label={tOrganizations(
                status.online
                  ? "inStore.invoicePrinter.online"
                  : "inStore.invoicePrinter.offline",
              )}
              size="small"
              variant="outlined"
            />
          )}
        </ActionsStack>
        <Typography variant="body2">
          {tOrganizations("inStore.invoicePrinter.description")}
        </Typography>
        {!data && error && <ErrorAlert onRetry={() => mutate()} />}
        {printer ? (
          <>
            <Alert severity="info">
              {tOrganizations("inStore.invoicePrinter.steps")}
            </Alert>
            <CardsStack>
              <CopyField
                label={tOrganizations("inStore.invoicePrinter.username")}
                value={printer.username}
              />
              {credentials && (
                <CopyField
                  label={tOrganizations("inStore.invoicePrinter.password")}
                  value={credentials.password}
                />
              )}
              <CopyField
                label={tOrganizations("inStore.invoicePrinter.url")}
                value={printer.url}
              />
            </CardsStack>
            <Stack>
              <Typography color="textSecondary" variant="body2">
                {tOrganizations("inStore.invoicePrinter.lastSeenAt")}
                {tCommon("colon")}
                {status?.lastSeenAt
                  ? format.dateTime(new Date(status.lastSeenAt), "short")
                  : tOrganizations("inStore.invoicePrinter.neverSeen")}
              </Typography>
              {status?.pollIntervalMs != null && (
                <Typography color="textSecondary" variant="body2">
                  {tOrganizations("inStore.invoicePrinter.pollInterval", {
                    seconds: Math.round(status.pollIntervalMs / 1000),
                  })}
                </Typography>
              )}
            </Stack>
            {credentials && (
              <Alert severity="warning">
                {tOrganizations("inStore.invoicePrinter.credentialsNotice")}
              </Alert>
            )}
            <ActionsStack direction="row">
              <Button
                disabled={closed}
                onClick={handleReset}
                variant="outlined"
              >
                {tOrganizations("inStore.invoicePrinter.reset")}
              </Button>
              <Button
                color="error"
                disabled={closed}
                onClick={handleRemove}
                variant="outlined"
              >
                {tOrganizations("inStore.invoicePrinter.remove")}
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
                {tOrganizations("inStore.invoicePrinter.setup")}
              </Button>
            </ActionsStack>
          )
        )}
      </StyledCardContent>
    </Card>
  );
};

interface OrderLabelCardProps {
  closed: boolean;
  organizationSlug: string;
}

const OrderLabelCard = ({ closed, organizationSlug }: OrderLabelCardProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const settingUrl = `/api/organizations/${organizationSlug}/order-label-setting`;

  const { data, error, mutate } = useSWR<OrderLabelSetting>(settingUrl);

  const handleUpdate = (setting: OrderLabelSetting) =>
    setDialog({
      content: (
        <UpdateOrderLabelDialog
          onUpdated={(updated) => mutate(updated, { revalidate: false })}
          setting={setting}
          settingUrl={settingUrl}
        />
      ),
      formId: UPDATE_ORDER_LABEL_FORM_ID,
      open: true,
      title: tOrganizations("inStore.orderLabel.update"),
    });

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tOrganizations("inStore.orderLabel.label")}
        </BoldTypography>
        <Typography variant="body2">
          {tOrganizations("inStore.orderLabel.description")}
        </Typography>
        <Alert severity="info">
          {tOrganizations("inStore.orderLabel.printerNotSupported")}
        </Alert>
        {!data && error && <ErrorAlert onRetry={() => mutate()} />}
        {data && (
          <>
            <Stack>
              <Typography variant="body2">
                {tOrganizations("inStore.orderLabel.size.label")}
                {tCommon("colon")}
                {tOrganizations("inStore.orderLabel.size.value", {
                  height: data.heightMm,
                  width: data.widthMm,
                })}
              </Typography>
              <Typography variant="body2">
                {tOrganizations("inStore.orderLabel.autoPrint.label")}
                {tCommon("colon")}
                {tOrganizations(
                  data.autoPrint
                    ? "inStore.orderLabel.autoPrint.on"
                    : "inStore.orderLabel.autoPrint.off",
                )}
              </Typography>
            </Stack>
            <OrderLabelPreview
              heightMm={data.heightMm}
              settingUrl={settingUrl}
              widthMm={data.widthMm}
            />
            <ActionsStack direction="row">
              <Button
                disabled={closed}
                onClick={() => handleUpdate(data)}
                variant="outlined"
              >
                {tOrganizations("inStore.orderLabel.update")}
              </Button>
            </ActionsStack>
          </>
        )}
      </StyledCardContent>
    </Card>
  );
};

interface KitchenStationItemProps {
  closed: boolean;
  onChanged: () => Promise<unknown>;
  organizationSlug: string;
  station: KitchenStation;
}

const KitchenStationItem = ({
  closed,
  onChanged,
  organizationSlug,
  station: { id, name },
}: KitchenStationItemProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const stationUrl = `/api/organizations/${organizationSlug}/kitchen-stations/${id}`;

  const handleRename = () =>
    setDialog({
      content: (
        <RenameKitchenStationDialog
          name={name}
          onChanged={onChanged}
          stationUrl={stationUrl}
        />
      ),
      formId: "rename-kitchen-station-form",
      open: true,
      title: tOrganizations("inStore.kitchenStations.rename"),
    });

  const handleRemove = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tOrganizations("inStore.kitchenStations.removeConfirm", { name })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(stationUrl, { method: "DELETE" });
          enqueueSnackbar(
            tOrganizations("inStore.kitchenStations.removeSuccess", { name }),
            { variant: "success" },
          );
        } finally {
          await onChanged();
        }
      },
      open: true,
      title: tOrganizations("inStore.kitchenStations.remove"),
    });

  return (
    <KitchenStationStack direction="row">
      <BoldTypography variant="body1">{name}</BoldTypography>
      <Button disabled={closed} onClick={handleRename} variant="outlined">
        {tOrganizations("inStore.kitchenStations.rename")}
      </Button>
      <Button
        color="error"
        disabled={closed}
        onClick={handleRemove}
        variant="outlined"
      >
        {tOrganizations("inStore.kitchenStations.remove")}
      </Button>
    </KitchenStationStack>
  );
};

interface KitchenStationsCardProps {
  closed: boolean;
  organizationSlug: string;
}

const KitchenStationsCard = ({
  closed,
  organizationSlug,
}: KitchenStationsCardProps) => {
  const tOrganizations = useTranslations("organizations");

  const stationsUrl = `/api/organizations/${organizationSlug}/kitchen-stations`;

  const {
    data: stations,
    error,
    mutate,
  } = useSWR<KitchenStation[]>(stationsUrl);

  const kitchenStationFormSchema = useKitchenStationFormSchema();

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<KitchenStationForm>({
    defaultValues: { name: "" },
    resolver: zodResolver(kitchenStationFormSchema),
  });

  const onSubmit = handleSubmit(async ({ name }) => {
    try {
      await fetcher<KitchenStation>(stationsUrl, {
        body: JSON.stringify({ name } satisfies CreateKitchenStationDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      reset();
      enqueueSnackbar(
        tOrganizations("inStore.kitchenStations.addSuccess", { name }),
        { variant: "success" },
      );

      await mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  });

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tOrganizations("inStore.kitchenStations.label")}
        </BoldTypography>
        <Typography variant="body2">
          {tOrganizations("inStore.kitchenStations.description")}
        </Typography>
        {!stations && error && <ErrorAlert onRetry={() => mutate()} />}
        {stations &&
          (stations.length ? (
            stations.map((station) => (
              <KitchenStationItem
                closed={closed}
                key={station.id}
                onChanged={mutate}
                organizationSlug={organizationSlug}
                station={station}
              />
            ))
          ) : (
            <Typography color="textSecondary" variant="body2">
              {tOrganizations("inStore.kitchenStations.empty")}
            </Typography>
          ))}
        {stations && (
          <AddPrinterForm onSubmit={onSubmit}>
            <TextField
              disabled={closed}
              error={!!errors.name}
              helperText={errors.name?.message}
              label={tOrganizations("inStore.kitchenStations.name.label")}
              placeholder={tOrganizations(
                "inStore.kitchenStations.name.placeholder",
              )}
              size="small"
              slotProps={{ htmlInput: { maxLength: 50 } }}
              {...register("name")}
            />
            <Button
              disabled={closed}
              loading={isSubmitting}
              type="submit"
              variant="outlined"
            >
              {tOrganizations("inStore.kitchenStations.add")}
            </Button>
          </AddPrinterForm>
        )}
      </StyledCardContent>
    </Card>
  );
};

interface OrganizationsSlugInStoreProps {
  organization: OrganizationResponse;
  organizationSlug: string;
}

const OrganizationsSlugInStore = ({
  organization,
  organizationSlug,
}: OrganizationsSlugInStoreProps) => {
  const closed = !!organization.closedAt;

  const tOrganizations = useTranslations("organizations");

  return (
    <CardsStack>
      <DineInQrCodeCard organizationSlug={organizationSlug} />
      <WifiCard closed={closed} organizationSlug={organizationSlug} />
      <DiningRulesCard organization={organization} />
      <OrderModeQrCodeCard
        label={tOrganizations("inStore.counter.label")}
        mode={ORDER_MODE.Counter}
        organizationSlug={organizationSlug}
      />
      <OrderModeQrCodeCard
        label={tOrganizations("inStore.driveThru.label")}
        mode={ORDER_MODE.DriveThru}
        organizationSlug={organizationSlug}
      />
      <WaitlistQrCodeCard organizationSlug={organizationSlug} />
      <OrderQrSecretCard closed={closed} organizationSlug={organizationSlug} />
      <InvoicePrinterCard closed={closed} organizationSlug={organizationSlug} />
      <OrderLabelCard closed={closed} organizationSlug={organizationSlug} />
      <KitchenStationsCard
        closed={closed}
        organizationSlug={organizationSlug}
      />
    </CardsStack>
  );
};

export default OrganizationsSlugInStore;
