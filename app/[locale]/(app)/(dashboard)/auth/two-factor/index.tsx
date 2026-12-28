"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useLayoutEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useSWRConfig } from "swr";

import {
  TWO_FACTOR_METHOD,
  type TwoFactorForm,
  type TwoFactorMethod,
  useTwoFactorFormSchema,
} from "./definitions";

import FormCard, {
  StyledCardActions,
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { query } from "@/constants/query";
import {
  DEFAULT_AUTHENTICATED_ROUTE,
  NO_ADMIN_ACCESS_ROUTE,
} from "@/constants/route";

import { zodResolver } from "@hookform/resolvers/zod";

import { useRouter } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import {
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  Link,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useAuthStore } from "@/providers/auth-store-provider";

import { getHref } from "@/utils/href";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const SwitchMethodStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface AuthTwoFactorProps {
  methods: string[];
  redirectTo?: string;
  signedIn: boolean;
}

const AuthTwoFactor = ({
  methods,
  redirectTo,
  signedIn,
}: AuthTwoFactorProps) => {
  const availableMethods: TwoFactorMethod[] = [
    ...(!methods.length || methods.includes(TWO_FACTOR_METHOD.TOTP)
      ? [TWO_FACTOR_METHOD.TOTP]
      : []),
    TWO_FACTOR_METHOD.BACKUP_CODE,
  ];

  const [method, setMethod] = useState(availableMethods[0]);
  const [isChallenged, setIsChallenged] = useState(false);

  const { setSession } = useAuthStore((state) => state);

  const twoFactorFormSchema = useTwoFactorFormSchema(method);

  const {
    clearErrors,
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<TwoFactorForm>({
    defaultValues: { code: "", trustDevice: false },
    resolver: zodResolver(twoFactorFormSchema),
  });

  // https://nextjs.org/docs/app/guides/preserving-ui-state#forms-inputs-and-state
  // 換頁後頁面只是藏起來，下次登入時不能還留著上次的驗證碼
  useLayoutEffect(
    () => () => {
      reset();
      setIsChallenged(false);
    },
    [reset],
  );

  const trustDevice = useWatch({ control, name: "trustDevice" });

  const { mutate } = useSWRConfig();

  const router = useRouter();

  const tAuth = useTranslations("auth");

  const signInHref = getHref("/auth/sign-in", {
    [query.redirectTo]: redirectTo,
  });

  const isBackupCode = method === TWO_FACTOR_METHOD.BACKUP_CODE;

  const handleMethodChange = (nextMethod: TwoFactorMethod) => () => {
    clearErrors();
    setValue("code", "");
    setMethod(nextMethod);
  };

  const showError = ({
    code,
    message,
  }: {
    code?: string;
    message?: string;
  }) => {
    // 錯太多次時，better-auth 會作廢這次登入
    const isOutOfAttempts = code === "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE";

    enqueueSnackbar(
      isOutOfAttempts ? tAuth("twoFactor.tooManyAttempts") : message,
      { variant: "error" },
    );

    if (
      isOutOfAttempts ||
      code === "INVALID_TWO_FACTOR_COOKIE" ||
      code === "UNAUTHORIZED"
    )
      router.replace(signInHref);
  };

  const onSubmit = handleSubmit(async (data: TwoFactorForm) => {
    // better-auth 只在密碼登入時要求第二步，用 Google 等方式登入的 session 要自己向後端要求
    if (signedIn && !isChallenged) {
      const { error } = await authClient.$fetch("/two-factor/challenge", {
        method: "POST",
      });

      if (error) {
        showError(error);

        return;
      }

      setIsChallenged(true);
    }

    const { error } =
      method === TWO_FACTOR_METHOD.BACKUP_CODE
        ? await authClient.twoFactor.verifyBackupCode(data)
        : await authClient.twoFactor.verifyTotp(data);

    if (error) {
      showError(error);

      return;
    }

    const { data: session, error: sessionError } =
      await authClient.getSession();
    if (!sessionError) setSession(session);
    // 通過之前，抽屜等共用元件的 API 都被後端拒絕，要重新取得
    if (signedIn || isChallenged) void mutate(() => true);

    const canAccessAdmin =
      !!sessionError ||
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
          email: session?.user.email ?? "",
        })}
      </span>,
      { variant: "success" },
    );

    router.replace(redirectTo || DEFAULT_AUTHENTICATED_ROUTE);
    if (sessionError) router.refresh();
  });

  return (
    <FormCard component="form" onSubmit={onSubmit}>
      <StyledCardHeader
        title={
          <StyledTypography align="center" color="primary" variant="h6">
            {tAuth("twoFactor.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <Typography align="center" color="textSecondary" variant="body2">
          {tAuth(`twoFactor.${method}.description`)}
        </Typography>
        <TextField
          autoComplete={isBackupCode ? "off" : "one-time-code"}
          error={!!errors.code}
          fullWidth
          helperText={errors.code?.message}
          label={tAuth(
            isBackupCode
              ? "twoFactor.backupCode.label"
              : "twoFactor.code.label",
          )}
          placeholder={tAuth(
            isBackupCode
              ? "twoFactor.backupCode.placeholder"
              : "twoFactor.code.placeholder",
          )}
          required
          slotProps={{
            htmlInput: isBackupCode ? undefined : { inputMode: "numeric" },
          }}
          {...register("code")}
        />
        {!signedIn && (
          <FormControlLabel
            control={
              <Checkbox
                checked={trustDevice}
                onChange={({ target: { checked } }) =>
                  setValue("trustDevice", checked)
                }
                size="small"
              />
            }
            label={
              <Typography variant="body2">
                {tAuth("twoFactor.trustDevice")}
              </Typography>
            }
          />
        )}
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
          {tAuth("twoFactor.verify")}
        </Button>
        <Divider flexItem />
        <SwitchMethodStack>
          {availableMethods
            .filter((availableMethod) => availableMethod !== method)
            .map((availableMethod) => (
              <Link
                component="button"
                key={availableMethod}
                onClick={handleMethodChange(availableMethod)}
                type="button"
                underline="hover"
                variant="body2"
              >
                {tAuth(`twoFactor.${availableMethod}.switch`)}
              </Link>
            ))}
          <Link href={signInHref} underline="hover" variant="body2">
            {tAuth("signIn.label")}
          </Link>
        </SwitchMethodStack>
      </StyledCardActions>
    </FormCard>
  );
};

export default AuthTwoFactor;
