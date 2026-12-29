"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import {
  type ReceiveTransferFormInput,
  type ReceiveTransferFormOutput,
  useReceiveTransferFormSchema,
} from "./definitions";
import ReceiveItemFields from "./ReceiveItemFields";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { Divider, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { InventoryTransfer } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";

export const RECEIVE_TRANSFER_FORM_ID = "receive-transfer-form";

interface ReceiveTransferDialogProps {
  onError: () => void;
  onReceived: (transfer: InventoryTransfer) => void;
  organizationSlug: string;
  transfer: InventoryTransfer;
}

const ReceiveTransferDialog = ({
  onError,
  onReceived,
  organizationSlug,
  transfer: { id: transferId, items },
}: ReceiveTransferDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const receiveTransferFormSchema = useReceiveTransferFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<ReceiveTransferFormInput, unknown, ReceiveTransferFormOutput>({
    defaultValues: {
      items: items.map(({ id, quantity, suggestedIngredient }) => ({
        id,
        ingredient: suggestedIngredient,
        quantity,
        receivedQuantity: String(Number(quantity)),
        shortageReason: "",
      })),
      note: "",
    },
    resolver: zodResolver(receiveTransferFormSchema),
  });

  const onSubmitHandler = async (values: ReceiveTransferFormOutput) => {
    try {
      setDialog({ confirmLoading: true });

      const { data } = await apiClient.POST(
        "/api/organizations/{organizationSlug}/inventory/transfers/{transferId}/receive",
        {
          params: { path: { organizationSlug, transferId } },
          body: {
            items: values.items.map(
              ({ id, ingredient, receivedQuantity, shortageReason }) => ({
                id,
                receivedQuantity,
                ...(ingredient &&
                  Number(receivedQuantity) > 0 && {
                    ingredientId: ingredient.id,
                  }),
                ...(shortageReason && { shortageReason }),
              }),
            ),
            note: values.note || null,
          },
        },
      );

      enqueueSnackbar(tInventory("transfers.actions.receive.success"), {
        variant: "success",
      });

      closeDialog();

      if (data) onReceived(data);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });

      onError();
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={RECEIVE_TRANSFER_FORM_ID} onSubmit={onSubmit}>
      {items.map((item, index) => (
        <ReceiveItemFields
          control={control}
          errors={errors.items?.[index]}
          index={index}
          isSubmitted={isSubmitted}
          item={item}
          key={item.id}
          organizationSlug={organizationSlug}
          setValue={setValue}
        />
      ))}
      <Divider />
      <TextField
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={`${tInventory("transfers.receivedNote.label")} ${tCommon("optional")}`}
        multiline
        {...register("note")}
      />
    </FormBox>
  );
};

export default ReceiveTransferDialog;
