"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import { type ReplyForm, useReplyFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { ReplyOrderReviewDto, StoreOrderReview } from "@/types/orders";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const REPLY_FORM_ID = "order-review-reply-form";

interface ReplyDialogProps {
  mutate: () => void;
  organizationSlug: string;
  review: StoreOrderReview;
}

const ReplyDialog = ({
  mutate,
  organizationSlug,
  review,
}: ReplyDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrders = useTranslations("orders");

  const replyFormSchema = useReplyFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<ReplyForm>({
    defaultValues: { reply: review.reply ?? "" },
    resolver: zodResolver(replyFormSchema),
  });

  const onSubmitHandler = async ({ reply }: ReplyForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(
        `/api/organizations/${organizationSlug}/reviews/${review.id}/reply`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reply } satisfies ReplyOrderReviewDto),
        },
      );

      enqueueSnackbar(
        tOrders("reviews.actions.reply.success", {
          orderNumber: review.orderNumber,
        }),
        { variant: "success" },
      );

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={REPLY_FORM_ID} onSubmit={onSubmit}>
      <TextField
        error={!!errors.reply}
        fullWidth
        helperText={errors.reply?.message}
        label={tOrders("reviews.reply")}
        minRows={3}
        multiline
        required
        {...register("reply")}
      />
    </FormBox>
  );
};

export default ReplyDialog;
