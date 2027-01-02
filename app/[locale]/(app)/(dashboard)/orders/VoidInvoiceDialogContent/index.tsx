"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useSWRConfig } from "swr";
import useSWRImmutable from "swr/immutable";

import {
  CARRIER_TYPES,
  COMPANY_FIELDS,
  COMPANY_MAX_LENGTH,
  REISSUE_TYPES,
  type VoidInvoiceForm,
  getVoidInvoiceDefaults,
  isFinalStep,
  toReissueInvoice,
  useVoidInvoiceFormSchema,
} from "./definitions";

import DonateCodeAutocomplete from "@/components/DonateCodeAutocomplete";
import FormBox from "@/components/FormBox";
import ListRadioGroup from "@/components/ListRadioGroup";
import TextMaskCustom from "@/components/TextMaskCustom";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  ArrowBack,
  Business,
  Person,
  ReceiptLong,
  VolunteerActivism,
} from "@mui/icons-material";
import {
  Alert,
  Button,
  Checkbox,
  CircularProgress,
  FormControl,
  FormControlLabel,
  FormHelperText,
  MenuItem,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { DonateCodeType } from "@/types/donateCodes";
import type {
  CheckBarcodeEcpayDto,
  CheckBarcodeEcpayResponse,
} from "@/types/ecpay";
import type { BusinessInfoResponse } from "@/types/gcis";
import type { AdminOrderResponse, VoidInvoiceDto } from "@/types/orders";

import { isValidBusinessNumber } from "@/utils/businessNumber";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";

const BackButton = styled(Button)({
  alignSelf: "flex-start",
});

const REISSUE_TYPE_ICONS = {
  company: Business,
  donate: VolunteerActivism,
  personal: Person,
  same: ReceiptLong,
} as const satisfies Record<(typeof REISSUE_TYPES)[number], React.ElementType>;

export const VOID_INVOICE_FORM_ID = "void-invoice-form";

interface VoidInvoiceDialogContentProps {
  mutate: () => void;
  order: AdminOrderResponse;
  organizationSlug: string;
}

const VoidInvoiceDialogContent = ({
  mutate,
  order,
  organizationSlug,
}: VoidInvoiceDialogContentProps) => {
  const { closeDialog, confirmLoading, setDialog } = useDialogStore(
    (state) => state,
  );

  const tOrder = useTranslations("order");
  const tOrders = useTranslations("orders");
  const tValidation = useTranslations("validation");

  const { invoice } = order;
  const isCompany = invoice?.type === "company";
  const reissues =
    order.orderStatus !== "OrderCancelled" &&
    order.orderStatus !== "OrderReturned";

  const [isReviewing, setIsReviewing] = useState(false);

  const voidInvoiceFormSchema = useVoidInvoiceFormSchema({
    isReviewing,
    reissues,
  });

  const {
    clearErrors,
    control,
    formState: { errors, isSubmitted },
    getValues,
    handleSubmit,
    register,
    setError,
    setValue,
  } = useForm<VoidInvoiceForm>({
    defaultValues: getVoidInvoiceDefaults(invoice),
    resolver: zodResolver(voidInvoiceFormSchema),
  });

  const [
    buyerConsented,
    carrierNum,
    carrierType,
    customerAddr,
    customerIdentifier,
    customerName,
    donateCode,
    reissueType,
  ] = useWatch({
    control,
    name: [
      "buyerConsented",
      "carrierNum",
      "carrierType",
      "customerAddr",
      "customerIdentifier",
      "customerName",
      "donateCode",
      "reissueType",
    ],
  });
  const companyValues = { customerAddr, customerName };

  const resetConsent = () => {
    setValue("buyerConsented", false);
    clearErrors("buyerConsented");
  };

  const review = (nextIsReviewing: boolean) => {
    resetConsent();
    setIsReviewing(nextIsReviewing);
    setDialog({
      confirmText: nextIsReviewing
        ? tOrders("actions.voidInvoice.review.confirm")
        : "",
    });
  };

  const fillCompany = (
    company: Record<(typeof COMPANY_FIELDS)[number], string>,
  ) => {
    for (const field of COMPANY_FIELDS)
      setValue(
        field,
        company[field].trim().slice(0, COMPANY_MAX_LENGTH[field]),
      );
    clearErrors(COMPANY_FIELDS);
  };

  const fillRegistered = ({
    address,
    name,
  }: Pick<BusinessInfoResponse, "address" | "name">) =>
    fillCompany({ customerAddr: address, customerName: name });

  const fillFromInvoice = () => {
    if (COMPANY_FIELDS.some((field) => getValues(field))) return;

    fillCompany({
      customerAddr: invoice?.customerAddr ?? "",
      customerName: invoice?.customerName ?? "",
    });
  };

  // https://swr.vercel.app/docs/advanced/cache#access-current-cache-provider
  const { cache } = useSWRConfig();

  // https://swr.vercel.app/docs/revalidation#disable-automatic-revalidations
  const {
    data: company,
    error: companyError,
    isLoading: isCompanyLoading,
  } = useSWRImmutable<BusinessInfoResponse, FetchError>(
    reissueType === "company" && isValidBusinessNumber(customerIdentifier)
      ? `/api/gcis/${customerIdentifier}`
      : null,
    {
      onError: () => {
        if (customerIdentifier === invoice?.customerIdentifier)
          fillFromInvoice();
      },
      onSuccess: fillRegistered,
      shouldRetryOnError: false,
    },
  );

  // 原發票的統編查得到，代表名稱與地址是用那個統編帶入的，不能沿用到別的統編
  useSWRImmutable<BusinessInfoResponse, FetchError>(
    companyError &&
      isCompany &&
      invoice.customerIdentifier &&
      invoice.customerIdentifier !== customerIdentifier
      ? `/api/gcis/${invoice.customerIdentifier}`
      : null,
    {
      onError: (error) => {
        if (error.status === 404) fillFromInvoice();
      },
      shouldRetryOnError: false,
    },
  );

  const fillFromCache = (identifier: string) => {
    const cached: BusinessInfoResponse | undefined = cache.get(
      `/api/gcis/${identifier}`,
    )?.data;
    if (cached) fillRegistered(cached);

    return !!cached;
  };

  // https://swr.vercel.app/docs/revalidation#disable-automatic-revalidations
  const { data: donateCodes } = useSWRImmutable<DonateCodeType[]>(
    reissueType === "donate" ? "/api/donate-codes" : null,
  );

  const isRegistered = !!company?.address.trim() && !!company.name.trim();

  const companyErrorMessage =
    companyError &&
    tOrders(
      companyError.status === 404
        ? "actions.voidInvoice.customerIdentifier.notFound"
        : "actions.voidInvoice.customerIdentifier.unavailable",
    );

  // 查詢失敗時和結帳頁一樣放行，只擋確定不存在的條碼
  const isMobileBarcodeMissing = async (barCode: string) => {
    setDialog({ confirmLoading: true });

    const barcode = await fetcher<CheckBarcodeEcpayResponse>(
      "/api/ecpay/check-barcode",
      {
        body: JSON.stringify({
          barCode,
          organizationSlug,
        } satisfies CheckBarcodeEcpayDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    ).catch(() => null);

    setDialog({ confirmLoading: false });

    return barcode?.isExist === false;
  };

  const onSubmitHandler = async (values: VoidInvoiceForm) => {
    const buyer = reissues ? toReissueInvoice(values) : undefined;

    if (buyer && !isReviewing) {
      if (
        buyer.carrierType === "mobile" &&
        (await isMobileBarcodeMissing(values.carrierNum))
      )
        return setError("carrierNum", {
          message: tValidation("carrierNum.mobile.notFound"),
        });

      return review(true);
    }

    setDialog({ confirmLoading: true });

    try {
      await fetcher(
        `/api/organizations/${organizationSlug}/orders/${order.id}/invoice/void`,
        {
          body: JSON.stringify({
            buyerConsented: true,
            invoice: buyer,
            reason: values.reason,
          } satisfies VoidInvoiceDto),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      );

      enqueueSnackbar(
        tOrders("actions.voidInvoice.success", {
          orderNumber: order.orderNumber,
        }),
        { variant: "success" },
      );

      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setDialog({ confirmLoading: false });
      mutate();
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  if (invoice?.voidBlocker)
    return (
      <Alert severity="info">
        {tOrders.rich(`actions.voidInvoice.blocked.${invoice.voidBlocker}`, {
          bold: (chunks) => <strong>{chunks}</strong>,
          invoiceNumber: invoice.invoiceNumber || "",
        })}
      </Alert>
    );

  const consentField = (
    <FormControl
      disabled={confirmLoading}
      error={!!errors.buyerConsented}
      required
    >
      <FormControlLabel
        control={
          <Checkbox
            checked={buyerConsented}
            onChange={(_, checked) =>
              setValue("buyerConsented", checked, {
                shouldValidate: isSubmitted,
              })
            }
            slotProps={{ input: { ref: register("buyerConsented").ref } }}
          />
        }
        label={tOrders(
          reissues
            ? "actions.voidInvoice.buyerConsented.reissue"
            : "actions.voidInvoice.buyerConsented.void",
        )}
      />
      {errors.buyerConsented && (
        <FormHelperText>{errors.buyerConsented.message}</FormHelperText>
      )}
    </FormControl>
  );

  if (isReviewing) {
    const donee = donateCodes?.find((code) => code.donateCode === donateCode);
    const reviewed = [
      {
        label: tOrder("checkout.invoice.title"),
        value:
          reissueType &&
          reissueType !== "same" &&
          tOrder(`checkout.invoice.${reissueType}`),
      },
      ...(reissueType === "personal"
        ? [
            {
              label: tOrder("checkout.invoice.carrierType.label"),
              value: carrierType && tOrder(`checkout.invoice.${carrierType}`),
            },
            {
              label: tOrder("checkout.invoice.carrierNum"),
              value: carrierType === "none" ? "" : carrierNum,
            },
          ]
        : []),
      ...(reissueType === "company"
        ? (["customerIdentifier", ...COMPANY_FIELDS] as const).map((field) => ({
            label: tOrder(`checkout.invoice.${field}`),
            value: getValues(field),
          }))
        : []),
      ...(reissueType === "donate"
        ? [
            {
              label: tOrder("checkout.invoice.donateCode.label"),
              value: [donee?.donateNm, donateCode].filter(Boolean).join(" "),
            },
          ]
        : []),
    ].filter(({ value }) => value);

    return (
      <FormBox id={VOID_INVOICE_FORM_ID} onSubmit={onSubmit}>
        <Alert severity="warning">
          {tOrders.rich("actions.voidInvoice.review.description", {
            bold: (chunks) => <strong>{chunks}</strong>,
            invoiceNumber: invoice?.invoiceNumber || "",
          })}
        </Alert>
        {reviewed.map(({ label, value }) => (
          <TextField
            key={label}
            label={label}
            multiline
            size="small"
            slotProps={{ input: { readOnly: true } }}
            value={value}
          />
        ))}
        {consentField}
        <BackButton
          disabled={confirmLoading}
          onClick={() => review(false)}
          startIcon={<ArrowBack />}
        >
          {tOrders("actions.voidInvoice.review.back")}
        </BackButton>
      </FormBox>
    );
  }

  return (
    <FormBox id={VOID_INVOICE_FORM_ID} onSubmit={onSubmit}>
      <Alert severity="warning">
        {tOrders.rich(
          reissues
            ? "actions.voidInvoice.confirm"
            : "actions.voidInvoice.confirmWithoutReissue",
          {
            bold: (chunks) => <strong>{chunks}</strong>,
            invoiceNumber: invoice?.invoiceNumber || "",
          },
        )}
      </Alert>
      <TextField
        disabled={confirmLoading}
        error={!!errors.reason}
        helperText={errors.reason?.message}
        label={tOrders("actions.voidInvoice.reason.label")}
        placeholder={tOrders(
          reissues
            ? "actions.voidInvoice.reason.placeholder"
            : "actions.voidInvoice.reason.placeholderWithoutReissue",
        )}
        required
        size="small"
        slotProps={{ htmlInput: { maxLength: 20 } }}
        {...register("reason")}
      />
      {reissues && (
        <ListRadioGroup
          error={!!errors.reissueType}
          helperText={errors.reissueType?.message}
          inputRef={register("reissueType").ref}
          label={tOrders("actions.voidInvoice.reissueType.label")}
          onChange={(_, value) => {
            if (value === "company") fillFromCache(customerIdentifier);
            resetConsent();
            setValue("reissueType", value as (typeof REISSUE_TYPES)[number], {
              shouldValidate: isSubmitted,
            });
          }}
          options={REISSUE_TYPES.map((type) => {
            const Icon = REISSUE_TYPE_ICONS[type];

            return {
              disabled: confirmLoading,
              icon: <Icon fontSize="small" />,
              label:
                type === "same"
                  ? tOrders("actions.voidInvoice.reissueType.same")
                  : tOrder(`checkout.invoice.${type}`),
              value: type,
            };
          })}
          required
          value={reissueType}
        />
      )}
      {reissues &&
        invoice?.type === "donate" &&
        reissueType &&
        reissueType !== "same" && (
          <Alert severity="info">
            {tOrders("actions.voidInvoice.reissueType.donated")}
          </Alert>
        )}
      {reissues && reissueType === "personal" && (
        <TextField
          disabled={confirmLoading}
          error={!!errors.carrierType}
          helperText={errors.carrierType?.message}
          label={tOrder("checkout.invoice.carrierType.label")}
          onChange={(event) => {
            const nextCarrierType = event.target
              .value as VoidInvoiceForm["carrierType"];
            setValue(
              "carrierNum",
              (nextCarrierType === invoice?.carrierType &&
                invoice.carrierNum) ||
                "",
            );
            clearErrors("carrierNum");
            setValue("carrierType", nextCarrierType, {
              shouldValidate: isSubmitted,
            });
          }}
          required
          select
          size="small"
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: (selected) =>
                selected ? (
                  tOrder(
                    `checkout.invoice.${selected as (typeof CARRIER_TYPES)[number]}`,
                  )
                ) : (
                  <em>{tOrder("checkout.invoice.carrierType.placeholder")}</em>
                ),
            },
          }}
          value={carrierType}
        >
          <MenuItem disabled value="">
            <em>{tOrder("checkout.invoice.carrierType.placeholder")}</em>
          </MenuItem>
          {CARRIER_TYPES.map((type) => (
            <MenuItem key={type} value={type}>
              {tOrder(`checkout.invoice.${type}`)}
            </MenuItem>
          ))}
        </TextField>
      )}
      {reissues &&
        reissueType === "personal" &&
        (carrierType === "mobile" || carrierType === "certificate") && (
          <TextField
            disabled={confirmLoading}
            error={!!errors.carrierNum}
            helperText={errors.carrierNum?.message}
            key={carrierType}
            label={tOrder("checkout.invoice.carrierNum")}
            required
            size="small"
            slotProps={{
              input: {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                inputComponent: TextMaskCustom as any,
                inputProps: {
                  mask:
                    carrierType === "mobile" ? "/*******" : "aa00000000000000",
                  placeholder:
                    carrierType === "mobile" ? "/AB12345" : "AB12345678901234",
                  uppercase: true,
                },
              },
            }}
            {...register("carrierNum")}
          />
        )}
      {reissues && reissueType === "donate" && (
        <DonateCodeAutocomplete
          disabled={confirmLoading}
          error={!!errors.donateCode}
          helperText={errors.donateCode?.message}
          label={tOrder("checkout.invoice.donateCode.label")}
          placeholder={tOrder("checkout.invoice.donateCode.placeholder")}
          required
          size="small"
          value={donateCode}
          {...register("donateCode")}
        />
      )}
      {reissues && reissueType === "company" && (
        <>
          <TextField
            disabled={confirmLoading}
            error={!!errors.customerIdentifier}
            helperText={
              errors.customerIdentifier?.message || companyErrorMessage
            }
            label={tOrder("checkout.invoice.customerIdentifier")}
            required
            size="small"
            slotProps={{
              htmlInput: { inputMode: "numeric", maxLength: 8 },
              input: {
                endAdornment: isCompanyLoading && (
                  <CircularProgress size={20} />
                ),
              },
            }}
            {...register("customerIdentifier", {
              onChange: (event) => {
                if (!fillFromCache(event.target.value))
                  fillRegistered({ address: "", name: "" });
              },
            })}
          />
          {(company || companyError) &&
            COMPANY_FIELDS.map((field) => (
              <TextField
                disabled={confirmLoading}
                error={!!errors[field]}
                helperText={errors[field]?.message}
                key={field}
                label={tOrder(`checkout.invoice.${field}`)}
                required
                size="small"
                slotProps={{
                  htmlInput: { maxLength: COMPANY_MAX_LENGTH[field] },
                  input: { readOnly: isRegistered },
                  // https://mui.com/material-ui/react-text-field/#shrink
                  inputLabel: { shrink: !!companyValues[field] || undefined },
                }}
                {...register(field)}
              />
            ))}
        </>
      )}
      {isFinalStep(reissueType, { isReviewing, reissues }) && consentField}
    </FormBox>
  );
};

export default VoidInvoiceDialogContent;
