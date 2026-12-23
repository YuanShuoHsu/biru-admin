"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useSWRConfig } from "swr";

import { type UpdateUserForm, useUpdateUserFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import UploadAvatars from "@/components/UploadAvatars";

import { LocaleEnum } from "@/enums/Locale";

import { zodResolver } from "@hookform/resolvers/zod";

import { deviceSessionsKey } from "@/hooks/useDeviceSessions";
import { useSession } from "@/hooks/useSession";
import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { authClient } from "@/lib/auth-client";

import {
  Checkbox,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useAuthStore } from "@/providers/auth-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";

import type { User } from "@/types/admins";

import { formatFullName } from "@/utils/auth";

const NameStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  gap: theme.spacing(2),
}));

const OptionsStack = styled(Stack)({
  width: "100%",
  flexDirection: "row",
  alignItems: "center",
});

interface UpdateUserDialogContentProps {
  mutateAdmins: () => void;
  user: User;
}

const UpdateUserDialogContent = ({
  mutateAdmins,
  user,
}: UpdateUserDialogContentProps) => {
  const session = useSession();
  const { setSession } = useAuthStore((state) => state);
  const { closeDialog, setDialog } = useDialogStore((state) => state);
  const { mutate } = useSWRConfig();

  const locale = useLocale();

  const uploadKey = `update-user-avatar-${user.id}`;
  const image = useUploadAvatarSrc(uploadKey, user.imageUrl);

  const tAdmins = useTranslations("admins");
  const tCommon = useTranslations("common");

  const updateUserFormSchema = useUpdateUserFormSchema();

  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    register,
  } = useForm<UpdateUserForm>({
    defaultValues: {
      lastName: user.lastName || undefined,
      firstName: user.firstName,
      email: user.email,
      bio: user.bio || "",
      emailSubscribed: user.emailSubscribed,
    },
    resolver: zodResolver(updateUserFormSchema),
  });

  const emailValue = useWatch({ control, name: "email" });
  const emailChanged = emailValue.trim().toLowerCase() !== user.email;

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(
      async ({ lastName, firstName, email, bio, emailSubscribed }) => {
        const changes = {
          ...((dirtyFields.firstName || dirtyFields.lastName) && {
            name: formatFullName(user.lang, firstName, lastName),
            firstName,
            lastName,
          }),
          ...(dirtyFields.email && { email }),
          ...(dirtyFields.bio && { bio }),
          ...(dirtyFields.emailSubscribed && { emailSubscribed }),
          ...(image !== (user.imageUrl || null) && { image }),
        };

        if (!Object.keys(changes).length) {
          closeDialog();

          return;
        }

        await authClient.admin.updateUser(
          { userId: user.id, data: changes },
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
                tAdmins("actions.updateUser.success", { email }),
                {
                  variant: "success",
                },
              );

              closeDialog();

              mutateAdmins();
              mutate(deviceSessionsKey);

              if (user.id === session?.user.id) {
                const { data, error } = await authClient.getSession();
                if (!error) setSession(data);
              }
            },
          },
        );
      },
    )(event);

  return (
    <FormBox id="update-user-form" onSubmit={onSubmit}>
      <UploadAvatars initialSrc={user.imageUrl} uploadKey={uploadKey} />
      <NameStack direction={locale === LocaleEnum.En ? "row-reverse" : "row"}>
        <TextField
          autoComplete="family-name"
          error={!!errors.lastName}
          fullWidth
          helperText={errors.lastName?.message}
          label={`${tAdmins("actions.updateUser.lastName.label")} ${tCommon("optional")}`}
          placeholder={tAdmins("actions.updateUser.lastName.placeholder")}
          {...register("lastName")}
        />
        <TextField
          autoComplete="given-name"
          error={!!errors.firstName}
          fullWidth
          helperText={errors.firstName?.message}
          label={tAdmins("actions.updateUser.firstName.label")}
          placeholder={tAdmins("actions.updateUser.firstName.placeholder")}
          required
          {...register("firstName")}
        />
      </NameStack>
      <TextField
        autoComplete="email"
        error={!!errors.email}
        fullWidth
        helperText={
          errors.email?.message ||
          (emailChanged && tAdmins("actions.updateUser.emailChangeHint"))
        }
        label={tAdmins("email.label")}
        placeholder={tAdmins("email.placeholder")}
        required
        type="email"
        {...register("email")}
      />
      <TextField
        error={!!errors.bio}
        fullWidth
        helperText={errors.bio?.message}
        label={`${tAdmins("actions.updateUser.bio.label")} ${tCommon("optional")}`}
        maxRows={4}
        multiline
        placeholder={tAdmins("actions.updateUser.bio.placeholder")}
        slotProps={{ htmlInput: { maxLength: 160 } }}
        {...register("bio")}
      />
      <OptionsStack>
        <FormControlLabel
          control={
            <Controller
              control={control}
              name="emailSubscribed"
              render={({ field: { onChange, value } }) => (
                <Checkbox checked={value} onChange={onChange} size="small" />
              )}
            />
          }
          label={
            <Typography variant="body2">
              {tAdmins("emailSubscribed.checkbox")}
            </Typography>
          }
        />
      </OptionsStack>
    </FormBox>
  );
};

export default UpdateUserDialogContent;
