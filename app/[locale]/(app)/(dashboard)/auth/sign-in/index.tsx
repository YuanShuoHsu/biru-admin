// https://nextjs.org/docs/app/guides/authentication
// https://mui.com/toolpad/core/react-sign-in-page/
// https://mui.com/store/sign-in/

"use client";

import Cookies from "js-cookie";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useLayoutEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { type SignInForm, useSignInFormSchema } from "./definitions";

import FormCard, {
  StyledCardActions,
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";
import GoogleButton from "@/components/GoogleButton";

import { query } from "@/constants/query";
import {
  DEFAULT_AUTHENTICATED_ROUTE,
  NO_ADMIN_ACCESS_ROUTE,
} from "@/constants/route";
import { REMEMBER_ME } from "@/constants/sign-in";

import { useStorefrontHref } from "@/hooks/useAuth";

import { zodResolver } from "@hookform/resolvers/zod";

import { useRouter } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import { Key, Visibility, VisibilityOff } from "@mui/icons-material";
import {
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Link,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useAuthStore } from "@/providers/auth-store-provider";
import { useCountdownStore } from "@/providers/countdown-store-provider";

import { getEmailCountdownKey } from "@/stores/countdown-store";

import { getHref } from "@/utils/href";
import {
  handleMouseDownPassword,
  handleMouseUpPassword,
} from "@/utils/password";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const OptionsStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const SwitchAuthStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

interface AuthSignInProps {
  redirectTo?: string;
  rememberMe: boolean;
}

const AuthSignIn = ({ redirectTo, rememberMe }: AuthSignInProps) => {
  const [showPassword, setShowPassword] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);

  const forgotPasswordHref = getHref("/auth/forgot-password", {
    [query.redirectTo]: redirectTo,
  });

  const storefrontHref = useStorefrontHref();
  const signUpHref = storefrontHref("/auth/sign-up");

  const { setSession } = useAuthStore((state) => state);

  const { items, startCountdown } = useCountdownStore((state) => state);

  const signInFormSchema = useSignInFormSchema();

  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    resetField,
  } = useForm<SignInForm>({
    defaultValues: {
      email: "",
      password: "",
      rememberMe,
    },
    resolver: zodResolver(signInFormSchema),
  });

  // https://nextjs.org/docs/app/guides/preserving-ui-state#forms-inputs-and-state
  // 換頁後頁面只是藏起來，登出回來時不能還留著密碼
  useLayoutEffect(
    () => () => {
      resetField("password");
      setPasskeyLoading(false);
      setShowPassword(false);
    },
    [resetField],
  );

  const router = useRouter();

  const tAuth = useTranslations("auth");

  const handleClickShowPassword = () => setShowPassword((show) => !show);

  const handleRememberMeChange =
    (onChange: (value: boolean) => void) =>
    ({ target: { checked } }: React.ChangeEvent<HTMLInputElement>) => {
      Cookies.set(REMEMBER_ME, String(checked), { expires: 365 });
      onChange(checked);
    };

  const completeSignIn = async (email: string) => {
    const { data: session, error } = await authClient.getSession();
    if (!error) setSession(session);

    const canAccessAdmin =
      !!error ||
      session?.user.role === "admin" ||
      (await authClient.organization.list()).data?.length !== 0;

    if (!canAccessAdmin) {
      router.replace(
        getHref(NO_ADMIN_ACCESS_ROUTE, {
          [query.redirectTo]: redirectTo,
        }),
      );

      return;
    }

    enqueueSnackbar(
      <span>
        {tAuth.rich("signIn.success", {
          bold: (chunks) => <strong>{chunks}</strong>,
          email,
        })}
      </span>,
      { variant: "success" },
    );

    router.replace(redirectTo || DEFAULT_AUTHENTICATED_ROUTE);
    if (error) router.refresh();
  };

  const passkeyErrorMessage = ({
    code,
    message,
  }: {
    code?: string;
    message?: string;
  }) => {
    if (
      code === "ERROR_CEREMONY_ABORTED" ||
      code === "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY"
    )
      return tAuth("signIn.passkeyErrors.cancelled");
    // 瀏覽器端的 WebAuthn 錯誤沒有經過後端翻譯
    if (
      !code ||
      !message ||
      code.startsWith("ERROR_") ||
      code === "AUTH_CANCELLED" ||
      code === "UNKNOWN_ERROR"
    )
      return tAuth("signIn.passkeyErrors.failed");

    return message;
  };

  // https://better-auth.com/docs/plugins/passkey
  const handlePasskeySignIn = async () => {
    setPasskeyLoading(true);

    const { data, error } = await authClient.signIn.passkey();

    if (error) {
      setPasskeyLoading(false);

      enqueueSnackbar(passkeyErrorMessage(error), { variant: "error" });

      return;
    }

    await completeSignIn(data.user.email);
  };

  const onSubmit = handleSubmit(async (data: SignInForm) => {
    await authClient.signIn.email(
      { ...data },
      {
        onError: async ({ error: { code, message } }) => {
          if (code === "EMAIL_NOT_VERIFIED") {
            const countdownKey = getEmailCountdownKey(
              "verify-email",
              data.email,
            );

            if (!items[countdownKey]) {
              await authClient.sendVerificationEmail(
                { email: data.email },
                {
                  onError: ({ error: { message } }) => {
                    enqueueSnackbar(message, { variant: "error" });
                  },
                  onSuccess: () => {
                    startCountdown(countdownKey);
                  },
                },
              );
            }

            router.push({
              pathname: "/auth/verify-email",
              query: {
                [query.email]: data.email,
                [query.redirectTo]: redirectTo,
              },
            });

            return;
          }

          enqueueSnackbar(message, {
            variant: "error",
          });
        },
        onSuccess: async ({ data: result }) => {
          if (result.twoFactorRedirect) {
            router.push({
              pathname: "/auth/two-factor",
              query: {
                [query.methods]: result.twoFactorMethods.join(","),
                [query.redirectTo]: redirectTo,
              },
            });

            return;
          }

          await completeSignIn(data.email);
        },
      },
    );
  });

  return (
    <FormCard component="form" onSubmit={onSubmit}>
      <StyledCardHeader
        title={
          <StyledTypography align="center" color="primary" variant="h6">
            {tAuth("signIn.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <GoogleButton action="signIn" redirectTo={redirectTo} />
        <Button
          fullWidth
          loading={passkeyLoading}
          loadingPosition="end"
          onClick={handlePasskeySignIn}
          size="large"
          startIcon={<Key />}
          variant="outlined"
        >
          {tAuth("signIn.passkey")}
        </Button>
        <Divider flexItem>{tAuth("or")}</Divider>
        <TextField
          autoComplete="email"
          error={!!errors.email}
          fullWidth
          helperText={errors.email?.message}
          label={tAuth("email.label")}
          placeholder={tAuth("email.placeholder")}
          required
          type="email"
          {...register("email")}
        />
        <TextField
          autoComplete="current-password"
          error={!!errors.password}
          fullWidth
          helperText={errors.password?.message}
          label={tAuth("password.label")}
          placeholder={tAuth("password.placeholder")}
          required
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="start">
                  <IconButton
                    aria-label={
                      showPassword
                        ? tAuth("hidePassword")
                        : tAuth("showPassword")
                    }
                    onClick={handleClickShowPassword}
                    onMouseDown={handleMouseDownPassword}
                    onMouseUp={handleMouseUpPassword}
                    edge="end"
                  >
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
          type={showPassword ? "text" : "password"}
          {...register("password")}
        />
        <OptionsStack>
          <FormControlLabel
            control={
              <Controller
                control={control}
                name="rememberMe"
                render={({ field: { onChange, value } }) => (
                  <Checkbox
                    checked={value}
                    onChange={handleRememberMeChange(onChange)}
                    size="small"
                  />
                )}
              />
            }
            label={
              <Typography variant="body2">{tAuth("rememberMe")}</Typography>
            }
          />
          <Link href={forgotPasswordHref} underline="hover" variant="body2">
            {tAuth("forgotPassword.label")}
          </Link>
        </OptionsStack>
      </StyledCardContent>
      <StyledCardActions disableSpacing>
        <Button
          fullWidth
          loading={isSubmitting}
          loadingPosition="end"
          size="large"
          type="submit"
          variant="contained"
        >
          {tAuth("signIn.label")}
        </Button>
        <Divider flexItem />
        <SwitchAuthStack>
          <Typography variant="body2">{tAuth("noAccount")}</Typography>
          <Link href={signUpHref} underline="hover" variant="body2">
            {tAuth("signUp.label")}
          </Link>
        </SwitchAuthStack>
      </StyledCardActions>
    </FormCard>
  );
};

export default AuthSignIn;
