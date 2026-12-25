"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import {
  type EcpayMerchantForm,
  useEcpayMerchantFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { DialogContentText, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  EcpayMerchantKind,
  EcpayMerchants,
  UpdateEcpayMerchantDto,
} from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface UpdateEcpayMerchantDialogProps {
  creditCheckCodeConfigured: boolean;
  kind: EcpayMerchantKind;
  merchantId: string | null;
  onUpdated: (merchants: EcpayMerchants) => void;
  organizationId: string;
}

const UpdateEcpayMerchantDialog = ({
  creditCheckCodeConfigured,
  kind,
  merchantId,
  onUpdated,
  organizationId,
}: UpdateEcpayMerchantDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const ecpayMerchantFormSchema = useEcpayMerchantFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<EcpayMerchantForm>({
    defaultValues: {
      creditCheckCode: "",
      hashIv: "",
      hashKey: "",
      merchantId: merchantId ?? "",
    },
    resolver: zodResolver(ecpayMerchantFormSchema),
  });

  const onSubmitHandler = async ({
    creditCheckCode,
    ...credentials
  }: EcpayMerchantForm) => {
    try {
      setDialog({ confirmLoading: true });

      const updated = await fetcher<EcpayMerchants>(
        `/api/organizations/${organizationId}/ecpay-merchants/${kind}`,
        {
          body: JSON.stringify({
            ...credentials,
            ...(creditCheckCode && { creditCheckCode }),
          } satisfies UpdateEcpayMerchantDto),
          headers: { "Content-Type": "application/json" },
          method: "PUT",
        },
      );

      enqueueSnackbar(tOrganizations(`ecpayMerchants.${kind}.success`), {
        variant: "success",
      });

      closeDialog();

      onUpdated(updated);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="update-ecpay-merchant-form" onSubmit={onSubmit}>
      <DialogContentText>
        {tOrganizations("ecpayMerchants.hash.description")}
      </DialogContentText>
      <TextField
        error={!!errors.merchantId}
        fullWidth
        helperText={
          errors.merchantId?.message ??
          (kind === "payment"
            ? tOrganizations("ecpayMerchants.payment.merchantIdHelperText")
            : undefined)
        }
        label={tOrganizations("ecpayMerchants.merchantId")}
        slotProps={{ htmlInput: { maxLength: 10 } }}
        {...register("merchantId")}
      />
      <TextField
        error={!!errors.hashKey}
        fullWidth
        helperText={errors.hashKey?.message}
        label="HashKey"
        slotProps={{
          htmlInput: { autoComplete: "new-password", maxLength: 16 },
        }}
        type="password"
        {...register("hashKey")}
      />
      <TextField
        error={!!errors.hashIv}
        fullWidth
        helperText={errors.hashIv?.message}
        label="HashIV"
        slotProps={{
          htmlInput: { autoComplete: "new-password", maxLength: 16 },
        }}
        type="password"
        {...register("hashIv")}
      />
      {kind === "payment" && (
        <TextField
          error={!!errors.creditCheckCode}
          fullWidth
          helperText={
            errors.creditCheckCode?.message ??
            tOrganizations(
              creditCheckCodeConfigured
                ? "ecpayMerchants.creditCheckCode.keepHelperText"
                : "ecpayMerchants.creditCheckCode.helperText",
            )
          }
          label={tOrganizations("ecpayMerchants.creditCheckCode.optionalLabel")}
          slotProps={{
            htmlInput: {
              autoComplete: "new-password",
              inputMode: "numeric",
              maxLength: 10,
            },
          }}
          type="password"
          {...register("creditCheckCode")}
        />
      )}
    </FormBox>
  );
};

export default UpdateEcpayMerchantDialog;
