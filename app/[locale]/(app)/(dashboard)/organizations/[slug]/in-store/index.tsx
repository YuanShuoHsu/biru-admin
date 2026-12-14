"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { QRCodeCanvas } from "qrcode.react";
import { useCallback, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import useSWR, { useSWRConfig } from "swr";

import {
  type KitchenStationForm,
  type OrderTicketPrinterForm,
  useKitchenStationFormSchema,
  useOrderTicketPrinterFormSchema,
} from "./definitions";
import RenameKitchenStationDialog from "./RenameKitchenStationDialog";
import RenameOrderTicketPrinterDialog from "./RenameOrderTicketPrinterDialog";
import UpdateDineInTableCountDialog from "./UpdateDineInTableCountDialog";
import UpdateWifiDialog from "./UpdateWifiDialog";

import CopyField from "@/components/CopyField";
import ErrorAlert from "@/components/ErrorAlert";
import FormBox from "@/components/FormBox";
import { StyledCardContent } from "@/components/FormCard";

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
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CreateKitchenStationDto,
  CreateOrderTicketPrinterDto,
  DineInTableTokenResponse,
  KitchenStation,
  OrderModeTokenResponse,
  OrderQrSecretResponse,
} from "@/types/orders";
import type {
  InvoicePrinterSetting,
  OrganizationResponse,
  OrganizationWifi,
  Printer,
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
}

const OrderQrCode = ({ fileName, orderUrl }: OrderQrCodeProps) => {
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
      </ActionsStack>
    </>
  );
};

interface DineInQrCodeCardProps {
  canUpdateTableCount: boolean;
  organization: OrganizationResponse;
}

const DineInQrCodeCard = ({
  canUpdateTableCount,
  organization: initialOrganization,
}: DineInQrCodeCardProps) => {
  const [organization, setOrganization] = useState(initialOrganization);
  const [tableNumber, setTableNumber] = useState("");

  const { setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const { dineInTableCount, slug: organizationSlug } = organization;

  const isValidTableNumber =
    /^[1-9]\d*$/.test(tableNumber) &&
    Number(tableNumber) <= (dineInTableCount ?? 0);
  const isInvalidTableNumber = !!tableNumber && !isValidTableNumber;

  const fetchOrganization = useCallback(async () => {
    const data = await fetcher<OrganizationResponse>(
      `/api/organizations/${organizationSlug}`,
    );

    setOrganization(data);
  }, [organizationSlug]);

  const handleUpdateTableCount = () =>
    setDialog({
      content: (
        <UpdateDineInTableCountDialog
          fetchOrganization={fetchOrganization}
          organization={organization}
        />
      ),
      formId: "update-dine-in-table-count-form",
      open: true,
      title: tOrganizations("inStore.dineIn.actions.updateTableCount.title"),
    });

  const { data, error, mutate } = useSWR<DineInTableTokenResponse>(
    isValidTableNumber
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
        {dineInTableCount ? (
          <Typography variant="body2">
            {tOrganizations("inStore.dineIn.tableCount.label")}
            {tCommon("colon")}
            {tOrganizations("inStore.dineIn.tableCount.value", {
              count: dineInTableCount,
            })}
          </Typography>
        ) : (
          <Alert severity="info">
            {tOrganizations("inStore.dineIn.tableCount.notSet")}
          </Alert>
        )}
        {canUpdateTableCount && (
          <ActionsStack direction="row">
            <Button onClick={handleUpdateTableCount} variant="outlined">
              {tOrganizations("inStore.dineIn.actions.updateTableCount.title")}
            </Button>
          </ActionsStack>
        )}
        {!!dineInTableCount && (
          <TextField
            error={isInvalidTableNumber}
            helperText={
              isInvalidTableNumber
                ? tOrganizations("inStore.dineIn.tableNumber.invalid", {
                    count: dineInTableCount,
                  })
                : tOrganizations("inStore.dineIn.tableNumber.helperText")
            }
            label={tOrganizations("inStore.dineIn.tableNumber.label")}
            onChange={(event) => setTableNumber(event.target.value)}
            placeholder={tOrganizations(
              "inStore.dineIn.tableNumber.placeholder",
            )}
            slotProps={{ htmlInput: { inputMode: "numeric" } }}
            value={tableNumber}
          />
        )}
        {!data && error && <ErrorAlert onRetry={() => mutate()} />}
        {orderUrl && (
          <OrderQrCode
            fileName={`table-${tableNumber}-${organizationSlug}.png`}
            orderUrl={orderUrl}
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
          />
        )}
      </StyledCardContent>
    </Card>
  );
};

interface WifiCardProps {
  organizationSlug: string;
}

const WifiCard = ({ organizationSlug }: WifiCardProps) => {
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
              <Button onClick={() => handleUpdate(data)} variant="outlined">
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
  organizationSlug: string;
}

const OrderQrSecretCard = ({ organizationSlug }: OrderQrSecretCardProps) => {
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
              <Button color="error" onClick={handleRotate} variant="outlined">
                {tOrganizations("inStore.qrSecret.rotate")}
              </Button>
              {data.restorable && (
                <Button onClick={handleRestore} variant="outlined">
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
  organizationSlug: string;
}

const InvoicePrinterCard = ({ organizationSlug }: InvoicePrinterCardProps) => {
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
              <Button onClick={handleReset} variant="outlined">
                {tOrganizations("inStore.invoicePrinter.reset")}
              </Button>
              <Button color="error" onClick={handleRemove} variant="outlined">
                {tOrganizations("inStore.invoicePrinter.remove")}
              </Button>
            </ActionsStack>
          </>
        ) : (
          data && (
            <ActionsStack direction="row">
              <Button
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

interface OrderTicketPrinterItemProps {
  credentials: PrinterCredentials | null;
  multiple: boolean;
  onChanged: () => Promise<unknown>;
  onRegistered: (credentials: PrinterCredentials) => void;
  organizationSlug: string;
  printer: Printer;
}

const OrderTicketPrinterItem = ({
  credentials,
  multiple,
  onChanged,
  onRegistered,
  organizationSlug,
  printer,
}: OrderTicketPrinterItemProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const printerUrl = `/api/organizations/${organizationSlug}/order-ticket-printers/${printer.id}`;
  const name = printer.name ?? "";

  const handleReset = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tOrganizations("inStore.orderTicketPrinters.resetConfirm")}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          onRegistered(
            await fetcher<PrinterCredentials>(`${printerUrl}/credentials`, {
              method: "PUT",
            }),
          );
        } finally {
          await onChanged();
        }
      },
      open: true,
      title: tOrganizations("inStore.orderTicketPrinters.reset"),
    });

  const handleRemove = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tOrganizations("inStore.orderTicketPrinters.removeConfirm", {
            name,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(printerUrl, { method: "DELETE" });
          enqueueSnackbar(
            tOrganizations("inStore.orderTicketPrinters.removeSuccess", {
              name,
            }),
            { variant: "success" },
          );
        } finally {
          await onChanged();
        }
      },
      open: true,
      title: tOrganizations("inStore.orderTicketPrinters.remove"),
    });

  const handleRename = () =>
    setDialog({
      content: (
        <RenameOrderTicketPrinterDialog
          name={name}
          onChanged={onChanged}
          printerUrl={printerUrl}
        />
      ),
      formId: "rename-order-ticket-printer-form",
      open: true,
      title: tOrganizations("inStore.orderTicketPrinters.rename"),
    });

  const [settingDefault, setSettingDefault] = useState(false);

  const handleSetDefault = async () => {
    setSettingDefault(true);

    try {
      await fetcher<Printer>(`${printerUrl}/default`, { method: "PUT" });
      enqueueSnackbar(
        tOrganizations("inStore.orderTicketPrinters.setDefaultSuccess", {
          name,
        }),
        { variant: "success" },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await onChanged();
      setSettingDefault(false);
    }
  };

  const current = credentials ?? printer;

  return (
    <CardsStack>
      <ActionsStack direction="row">
        <BoldTypography variant="body1">{name}</BoldTypography>
        {multiple && printer.isDefault && (
          <Chip
            color="primary"
            label={tOrganizations("inStore.orderTicketPrinters.default")}
            size="small"
            variant="outlined"
          />
        )}
        <Chip
          color={printer.online ? "success" : "error"}
          label={tOrganizations(
            printer.online
              ? "inStore.orderTicketPrinters.online"
              : "inStore.orderTicketPrinters.offline",
          )}
          size="small"
          variant="outlined"
        />
      </ActionsStack>
      <CardsStack>
        <CopyField
          label={tOrganizations("inStore.orderTicketPrinters.username")}
          value={current.username}
        />
        {credentials && (
          <CopyField
            label={tOrganizations("inStore.orderTicketPrinters.password")}
            value={credentials.password}
          />
        )}
        <CopyField
          label={tOrganizations("inStore.orderTicketPrinters.url")}
          value={current.url}
        />
      </CardsStack>
      <Stack>
        <Typography color="textSecondary" variant="body2">
          {tOrganizations("inStore.orderTicketPrinters.lastSeenAt")}
          {tCommon("colon")}
          {printer.lastSeenAt
            ? format.dateTime(new Date(printer.lastSeenAt), "short")
            : tOrganizations("inStore.orderTicketPrinters.neverSeen")}
        </Typography>
        {printer.pollIntervalMs !== null && (
          <Typography color="textSecondary" variant="body2">
            {tOrganizations("inStore.orderTicketPrinters.pollInterval", {
              seconds: Math.round(printer.pollIntervalMs / 1000),
            })}
          </Typography>
        )}
      </Stack>
      {credentials && (
        <Alert severity="warning">
          {tOrganizations("inStore.orderTicketPrinters.credentialsNotice")}
        </Alert>
      )}
      <ActionsStack direction="row">
        {multiple && !printer.isDefault && (
          <Button
            loading={settingDefault}
            onClick={handleSetDefault}
            variant="outlined"
          >
            {tOrganizations("inStore.orderTicketPrinters.setDefault")}
          </Button>
        )}
        <Button onClick={handleRename} variant="outlined">
          {tOrganizations("inStore.orderTicketPrinters.rename")}
        </Button>
        <Button onClick={handleReset} variant="outlined">
          {tOrganizations("inStore.orderTicketPrinters.reset")}
        </Button>
        <Button color="error" onClick={handleRemove} variant="outlined">
          {tOrganizations("inStore.orderTicketPrinters.remove")}
        </Button>
      </ActionsStack>
    </CardsStack>
  );
};

interface OrderTicketPrintersCardProps {
  organizationSlug: string;
}

const OrderTicketPrintersCard = ({
  organizationSlug,
}: OrderTicketPrintersCardProps) => {
  const tOrganizations = useTranslations("organizations");

  const printersUrl = `/api/organizations/${organizationSlug}/order-ticket-printers`;

  const {
    data: printers,
    error,
    mutate,
  } = useSWR<Printer[]>(printersUrl, {
    refreshInterval: PRINTER_STATUS_REFRESH_MS,
  });

  const { mutate: mutateKey } = useSWRConfig();

  const refresh = () =>
    Promise.all([
      mutate(),
      mutateKey(`/api/organizations/${organizationSlug}/kitchen-stations`),
    ]);

  const [credentialsById, setCredentialsById] = useState<
    Record<string, PrinterCredentials>
  >({});

  const addCredentials = (credentials: PrinterCredentials) =>
    setCredentialsById((previous) => ({
      ...previous,
      [credentials.id]: credentials,
    }));

  const orderTicketPrinterFormSchema = useOrderTicketPrinterFormSchema();

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<OrderTicketPrinterForm>({
    defaultValues: { name: "" },
    resolver: zodResolver(orderTicketPrinterFormSchema),
  });

  const onSubmit = handleSubmit(async ({ name }) => {
    try {
      const created = await fetcher<PrinterCredentials>(printersUrl, {
        body: JSON.stringify({
          name,
        } satisfies CreateOrderTicketPrinterDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      addCredentials(created);
      reset();

      if (created.queuedCount)
        enqueueSnackbar(
          tOrganizations("inStore.orderTicketPrinters.queued", {
            count: created.queuedCount,
            name: created.name ?? "",
          }),
          { variant: "info" },
        );

      await refresh();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  });

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tOrganizations("inStore.orderTicketPrinters.label")}
        </BoldTypography>
        <Typography variant="body2">
          {tOrganizations("inStore.orderTicketPrinters.description")}
        </Typography>
        {!printers && error && <ErrorAlert onRetry={() => mutate()} />}
        {printers &&
          (printers.length ? (
            <>
              <Alert severity="info">
                {tOrganizations("inStore.orderTicketPrinters.steps")}
              </Alert>
              {printers.map((printer) => (
                <OrderTicketPrinterItem
                  credentials={credentialsById[printer.id] ?? null}
                  key={printer.id}
                  multiple={printers.length > 1}
                  onChanged={refresh}
                  onRegistered={addCredentials}
                  organizationSlug={organizationSlug}
                  printer={printer}
                />
              ))}
            </>
          ) : (
            <Typography color="textSecondary" variant="body2">
              {tOrganizations("inStore.orderTicketPrinters.empty")}
            </Typography>
          ))}
        {printers && (
          <AddPrinterForm onSubmit={onSubmit}>
            <TextField
              error={!!errors.name}
              helperText={errors.name?.message}
              label={tOrganizations("inStore.orderTicketPrinters.name.label")}
              placeholder={tOrganizations(
                "inStore.orderTicketPrinters.name.placeholder",
              )}
              size="small"
              slotProps={{ htmlInput: { maxLength: 50 } }}
              {...register("name")}
            />
            <Button loading={isSubmitting} type="submit" variant="outlined">
              {tOrganizations("inStore.orderTicketPrinters.add")}
            </Button>
          </AddPrinterForm>
        )}
      </StyledCardContent>
    </Card>
  );
};

interface KitchenStationItemProps {
  linkedToPrinter: boolean;
  onChanged: () => Promise<unknown>;
  organizationSlug: string;
  station: KitchenStation;
}

const KitchenStationItem = ({
  linkedToPrinter,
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
      {linkedToPrinter ? (
        <Typography color="textSecondary" variant="body2">
          {tOrganizations("inStore.kitchenStations.linkedToPrinter")}
        </Typography>
      ) : (
        <>
          <Button onClick={handleRename} variant="outlined">
            {tOrganizations("inStore.kitchenStations.rename")}
          </Button>
          <Button color="error" onClick={handleRemove} variant="outlined">
            {tOrganizations("inStore.kitchenStations.remove")}
          </Button>
        </>
      )}
    </KitchenStationStack>
  );
};

interface KitchenStationsCardProps {
  organizationSlug: string;
}

const KitchenStationsCard = ({
  organizationSlug,
}: KitchenStationsCardProps) => {
  const tOrganizations = useTranslations("organizations");

  const stationsUrl = `/api/organizations/${organizationSlug}/kitchen-stations`;

  const {
    data: stations,
    error,
    mutate,
  } = useSWR<KitchenStation[]>(stationsUrl);

  const { data: printers } = useSWR<Printer[]>(
    `/api/organizations/${organizationSlug}/order-ticket-printers`,
  );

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
                key={station.id}
                linkedToPrinter={
                  printers?.some((printer) => printer.id === station.id) ?? true
                }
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
            <Button loading={isSubmitting} type="submit" variant="outlined">
              {tOrganizations("inStore.kitchenStations.add")}
            </Button>
          </AddPrinterForm>
        )}
      </StyledCardContent>
    </Card>
  );
};

interface OrganizationsSlugInStoreProps {
  canUpdateTableCount: boolean;
  organization: OrganizationResponse;
  organizationSlug: string;
}

const OrganizationsSlugInStore = ({
  canUpdateTableCount,
  organization,
  organizationSlug,
}: OrganizationsSlugInStoreProps) => {
  const tOrganizations = useTranslations("organizations");

  return (
    <CardsStack>
      <DineInQrCodeCard
        canUpdateTableCount={canUpdateTableCount}
        organization={organization}
      />
      <WifiCard organizationSlug={organizationSlug} />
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
      <OrderQrSecretCard organizationSlug={organizationSlug} />
      <InvoicePrinterCard organizationSlug={organizationSlug} />
      <KitchenStationsCard organizationSlug={organizationSlug} />
      <OrderTicketPrintersCard organizationSlug={organizationSlug} />
    </CardsStack>
  );
};

export default OrganizationsSlugInStore;
