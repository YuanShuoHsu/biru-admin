"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import { type ReplyForm, useReplyFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { Rating, Stack, TextField, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { ReplyOrderReviewDto, StoreOrderReview } from "@/types/orders";

import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";

const ReviewStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(1),
}));

const CommentTypography = styled(Typography)({
  overflowWrap: "anywhere",
  whiteSpace: "pre-wrap",
});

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
          body: JSON.stringify({
            reply,
            previousRepliedAt: review.repliedAt,
          } satisfies ReplyOrderReviewDto),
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

      if ((error as FetchError).status === 409) mutate();
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={REPLY_FORM_ID} onSubmit={onSubmit}>
      <ReviewStack>
        <Rating readOnly size="small" value={review.rating} />
        {review.comment && (
          <CommentTypography variant="body2">
            {review.comment}
          </CommentTypography>
        )}
      </ReviewStack>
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
