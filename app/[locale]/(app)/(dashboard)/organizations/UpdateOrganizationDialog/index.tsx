"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import {
  type UpdateOrganizationForm,
  useUpdateOrganizationFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import UploadAvatars from "@/components/UploadAvatars";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { authClient } from "@/lib/auth-client";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Organization } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { uploadImage } from "@/utils/images";

interface UpdateOrganizationDialogProps {
  mutate: () => void;
  organization: Pick<Organization, "id" | "logo" | "name" | "slug">;
}

const UpdateOrganizationDialog = ({
  mutate,
  organization,
}: UpdateOrganizationDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const uploadKey = `update-organization-avatar-${organization.id}`;
  const logo = useUploadAvatarSrc(uploadKey, organization.logo);

  const tOrganizations = useTranslations("organizations");

  const updateOrganizationFormSchema = useUpdateOrganizationFormSchema();
  const {
    formState: { dirtyFields, errors },
    handleSubmit,
    register,
  } = useForm<UpdateOrganizationForm>({
    defaultValues: {
      name: organization.name,
      slug: organization.slug,
    },
    resolver: zodResolver(updateOrganizationFormSchema),
  });

  const onSubmitHandler = async ({ name, slug }: UpdateOrganizationForm) => {
    setDialog({ confirmLoading: true });

    let uploadedLogo: string | null | undefined;
    try {
      if (logo !== (organization.logo || null)) {
        uploadedLogo =
          logo &&
          (await uploadImage(
            `/api/organizations/${organization.slug}/logo`,
            logo,
          ));
      }
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
      return;
    }

    const changes = {
      ...(uploadedLogo !== undefined && { logo: uploadedLogo }),
      ...(dirtyFields.name && { name }),
      ...(dirtyFields.slug && { slug }),
    };

    if (!Object.keys(changes).length) {
      closeDialog();

      return;
    }

    await authClient.organization.update(
      { organizationId: organization.id, data: changes },
      {
        onError: ({ error: { message } }) => {
          enqueueSnackbar(message, { variant: "error" });

          setDialog({ confirmLoading: false });
        },
        onRequest: () => setDialog({ confirmLoading: true }),
        onSuccess: () => {
          const message = tOrganizations("actions.updateOrganization.success", {
            name,
          });
          enqueueSnackbar(message, { variant: "success" });

          closeDialog();

          mutate();
        },
      },
    );
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="update-organization-form" onSubmit={onSubmit}>
      <UploadAvatars initialSrc={organization.logo} uploadKey={uploadKey} />
      <TextField
        autoComplete="organization"
        error={!!errors.name}
        fullWidth
        helperText={errors.name?.message}
        label={tOrganizations("name.label")}
        placeholder={tOrganizations("name.placeholder")}
        required
        {...register("name")}
      />
      <TextField
        error={!!errors.slug}
        fullWidth
        helperText={errors.slug?.message}
        label={tOrganizations("slug.label")}
        placeholder={tOrganizations("slug.placeholder")}
        required
        {...register("slug")}
      />
    </FormBox>
  );
};

export default UpdateOrganizationDialog;
