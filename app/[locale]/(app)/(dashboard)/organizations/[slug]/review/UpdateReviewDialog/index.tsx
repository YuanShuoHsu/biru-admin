"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import {
  GOOGLE_REVIEW_URL_MAX_LENGTH,
  type UpdateReviewForm,
  useReviewFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  OrganizationResponse,
  UpdateOrganizationReviewSettingsDto,
} from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface UpdateReviewDialogProps {
  onUpdated: (organization: OrganizationResponse) => void;
  organization: OrganizationResponse;
}

const UpdateReviewDialog = ({
  onUpdated,
  organization,
}: UpdateReviewDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const reviewFormSchema = useReviewFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<UpdateReviewForm>({
    defaultValues: { googleReviewUrl: organization.googleReviewUrl ?? "" },
    resolver: zodResolver(reviewFormSchema),
  });

  const onSubmitHandler = async ({ googleReviewUrl }: UpdateReviewForm) => {
    try {
      setDialog({ confirmLoading: true });

      const updated = await fetcher<OrganizationResponse>(
        `/api/organizations/${organization.slug}/review-settings`,
        {
          body: JSON.stringify({
            googleReviewUrl: googleReviewUrl || null,
          } satisfies UpdateOrganizationReviewSettingsDto),
          headers: { "Content-Type": "application/json" },
          method: "PATCH",
        },
      );

      enqueueSnackbar(
        tOrganizations("review.actions.updateReview.success", {
          name: organization.name,
        }),
        { variant: "success" },
      );

      onUpdated(updated);

      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="update-review-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.googleReviewUrl}
        fullWidth
        helperText={
          errors.googleReviewUrl?.message ||
          tOrganizations("review.googleReviewUrl.helperText")
        }
        label={tOrganizations("review.googleReviewUrl.label")}
        placeholder={tOrganizations("review.googleReviewUrl.placeholder")}
        slotProps={{
          htmlInput: { maxLength: GOOGLE_REVIEW_URL_MAX_LENGTH },
        }}
        {...register("googleReviewUrl")}
      />
    </FormBox>
  );
};

export default UpdateReviewDialog;
