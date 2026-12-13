"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useSWRConfig } from "swr";

import {
  type SetUserPasswordForm,
  useSetUserPasswordFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import PasswordRuleList from "@/components/PasswordRuleList";

import { zodResolver } from "@hookform/resolvers/zod";

import { deviceSessionsKey } from "@/hooks/useDeviceSessions";
import { usePasswordValidation } from "@/hooks/usePasswordValidation";
import { useSession } from "@/hooks/useSession";

import { authClient } from "@/lib/auth-client";

import type { User } from "@/types/admins";

import { Visibility, VisibilityOff } from "@mui/icons-material";
import {
  Checkbox,
  FormControlLabel,
  IconButton,
  InputAdornment,
  TextField,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import {
  handleMouseDownPassword,
  handleMouseUpPassword,
} from "@/utils/password";

interface SetUserPasswordDialogContentProps {
  mutateAdmins: () => void;
  user: User;
}

const SetUserPasswordDialogContent = ({
  mutateAdmins,
  user,
}: SetUserPasswordDialogContentProps) => {
  const session = useSession();
  const { mutate } = useSWRConfig();
  const { closeDialog, setDialog } = useDialogStore((state) => state);
  const tAdmins = useTranslations("admins");
  const tAuth = useTranslations("auth");
  const setUserPasswordFormSchema = useSetUserPasswordFormSchema();

  const [showPassword, setShowPassword] = useState({
    newPassword: false,
    confirmPassword: false,
  });

  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<SetUserPasswordForm>({
    defaultValues: {
      email: user.email,
      newPassword: "",
      confirmPassword: "",
      revokeSessions: true,
    },
    resolver: zodResolver(setUserPasswordFormSchema),
  });

  const [newPassword, confirmPassword, revokeSessions] = useWatch({
    control,
    name: ["newPassword", "confirmPassword", "revokeSessions"],
  });

  const isCurrentUser = user.id === session?.user?.id;

  const {
    passwordRules,
    confirmPasswordRules,
    isPasswordError,
    isConfirmPasswordError,
    hasPassword,
    hasConfirmPassword,
  } = usePasswordValidation(newPassword, confirmPassword);

  const handleClickShowPassword =
    (key: "newPassword" | "confirmPassword") => () =>
      setShowPassword((prev) => ({ ...prev, [key]: !prev[key] }));

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(async ({ newPassword, revokeSessions }) => {
      await authClient.admin.setUserPassword(
        { userId: user.id, newPassword },
        {
          onError: ({ error: { message } }) => {
            enqueueSnackbar(message, {
              variant: "error",
            });
            setDialog({ confirmLoading: false });
          },
          onRequest: () => setDialog({ confirmLoading: true }),
          onSuccess: async () => {
            enqueueSnackbar(
              tAdmins("actions.setUserPassword.success", { email: user.email }),
              {
                variant: "success",
              },
            );

            if (revokeSessions) {
              const { error } = isCurrentUser
                ? await authClient.revokeOtherSessions()
                : await authClient.admin.revokeUserSessions({
                    userId: user.id,
                  });

              if (error) {
                enqueueSnackbar(
                  tAdmins("actions.setUserPassword.revokeSessionsFailed", {
                    message: error.message ?? "",
                  }),
                  { variant: "error" },
                );
              }

              mutateAdmins();
              mutate(deviceSessionsKey);
            }

            closeDialog();
          },
        },
      );
    })(event);

  return (
    <FormBox id="set-user-password-form" onSubmit={onSubmit}>
      <TextField
        autoComplete="email"
        error={!!errors.email}
        fullWidth
        helperText={errors.email?.message}
        label={tAdmins("email.label")}
        placeholder={tAdmins("email.placeholder")}
        required
        slotProps={{ input: { readOnly: true } }}
        type="email"
        {...register("email")}
      />
      <TextField
        autoComplete="new-password"
        error={isPasswordError}
        fullWidth
        helperText={
          <PasswordRuleList hasValue={hasPassword} rules={passwordRules} />
        }
        label={tAdmins("actions.setUserPassword.newPassword.label")}
        placeholder={tAdmins("actions.setUserPassword.newPassword.placeholder")}
        required
        slotProps={{
          formHelperText: { component: "div" },
          input: {
            endAdornment: (
              <InputAdornment position="start">
                <IconButton
                  aria-label={
                    showPassword.newPassword
                      ? tAuth("hidePassword")
                      : tAuth("showPassword")
                  }
                  edge="end"
                  onClick={handleClickShowPassword("newPassword")}
                  onMouseDown={handleMouseDownPassword}
                  onMouseUp={handleMouseUpPassword}
                >
                  {showPassword.newPassword ? (
                    <VisibilityOff />
                  ) : (
                    <Visibility />
                  )}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
        type={showPassword.newPassword ? "text" : "password"}
        {...register("newPassword")}
      />
      <TextField
        autoComplete="new-password"
        error={isConfirmPasswordError}
        fullWidth
        helperText={
          <PasswordRuleList
            hasValue={hasConfirmPassword}
            rules={confirmPasswordRules}
          />
        }
        label={tAdmins("actions.setUserPassword.confirmPassword.label")}
        placeholder={tAdmins(
          "actions.setUserPassword.confirmPassword.placeholder",
        )}
        required
        slotProps={{
          formHelperText: { component: "div" },
          input: {
            endAdornment: (
              <InputAdornment position="start">
                <IconButton
                  aria-label={
                    showPassword.confirmPassword
                      ? tAuth("hidePassword")
                      : tAuth("showPassword")
                  }
                  edge="end"
                  onClick={handleClickShowPassword("confirmPassword")}
                  onMouseDown={handleMouseDownPassword}
                  onMouseUp={handleMouseUpPassword}
                >
                  {showPassword.confirmPassword ? (
                    <VisibilityOff />
                  ) : (
                    <Visibility />
                  )}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
        type={showPassword.confirmPassword ? "text" : "password"}
        {...register("confirmPassword")}
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={revokeSessions}
            size="small"
            {...register("revokeSessions")}
          />
        }
        label={
          isCurrentUser
            ? tAdmins("actions.setUserPassword.revokeOtherSessions")
            : tAdmins("actions.setUserPassword.revokeSessions")
        }
        slotProps={{ typography: { variant: "body2" } }}
      />
    </FormBox>
  );
};

export default SetUserPasswordDialogContent;
