// https://nextjs.org/docs/app/guides/authentication
// https://mui.com/toolpad/core/react-sign-in-page/
// https://mui.com/store/sign-in/

"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import { useForm } from "react-hook-form";

import {
  type ForgotPasswordForm,
  useForgotPasswordFormSchema,
} from "./definitions";

import FormCard, {
  StyledCardActions,
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { query } from "@/constants/query";

import { zodResolver } from "@hookform/resolvers/zod";

import { authClient } from "@/lib/auth-client";

import { Button, Link, Stack, TextField, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCountdownStore } from "@/providers/countdown-store-provider";

import { getEmailCountdownKey } from "@/stores/countdown-store";

import { getHref } from "@/utils/href";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

interface AuthForgotPasswordProps {
  redirectTo?: string;
}

const AuthForgotPassword = ({ redirectTo }: AuthForgotPasswordProps) => {
  const [email, setEmail] = useState("");

  const { items, startCountdown } = useCountdownStore((state) => state);
  const countdown = items[getEmailCountdownKey("forgot-password", email)];
  const isCountingDown = countdown > 0;

  const forgotPasswordFormSchema = useForgotPasswordFormSchema();

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<ForgotPasswordForm>({
    defaultValues: { email: "" },
    resolver: zodResolver(forgotPasswordFormSchema),
  });

  const tAuth = useTranslations("auth");
  const sendPasswordResetLink = tAuth("sendPasswordResetLink");

  const signInHref = getHref("/auth/sign-in", {
    [query.redirectTo]: redirectTo,
  });

  const onSubmit = handleSubmit(async (data: ForgotPasswordForm) => {
    await authClient.requestPasswordReset(data, {
      onError: ({ error: { message } }) => {
        enqueueSnackbar(message, {
          variant: "error",
        });
      },
      onSuccess: () => {
        enqueueSnackbar(
          <span>
            {tAuth.rich("forgotPassword.success", {
              bold: (chunks) => <strong>{chunks}</strong>,
              email: data.email,
            })}
          </span>,
          { variant: "success" },
        );
        setEmail(data.email);
        startCountdown(getEmailCountdownKey("forgot-password", data.email));
      },
    });
  });

  return (
    <FormCard component="form" onSubmit={onSubmit}>
      <StyledCardHeader
        title={
          <StyledTypography align="center" color="primary" variant="h6">
            {tAuth("forgotPassword.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <TextField
          autoComplete="email"
          error={!!errors.email}
          fullWidth
          helperText={errors.email?.message}
          label={tAuth("email.label")}
          placeholder={tAuth("email.placeholder")}
          required
          type="email"
          {...register("email", {
            onChange: ({ target: { value } }) => setEmail(value),
          })}
        />
      </StyledCardContent>
      <StyledCardActions disableSpacing>
        <Button
          disabled={isCountingDown}
          fullWidth
          loading={isSubmitting}
          loadingPosition="end"
          size="large"
          type="submit"
          variant="contained"
        >
          {isCountingDown
            ? tAuth("forgotPassword.countdown", {
                actions: sendPasswordResetLink,
                seconds: countdown,
              })
            : sendPasswordResetLink}
        </Button>
        <StyledStack>
          <Typography variant="body2">{tAuth("rememberedPassword")}</Typography>
          <Link href={signInHref} underline="hover" variant="body2">
            {tAuth("signIn.label")}
          </Link>
        </StyledStack>
      </StyledCardActions>
    </FormCard>
  );
};

export default AuthForgotPassword;
