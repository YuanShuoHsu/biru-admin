"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type CreateOrganizationForm,
  useCreateOrganizationFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import UploadAvatars from "@/components/UploadAvatars";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { authClient } from "@/lib/auth-client";

import {
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Switch,
  TextField,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { UpdateOrganizationOpeningDto } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { uploadImage } from "@/utils/images";

import {
  type UpdateLocationForm,
  useUpdateLocationFormSchema,
} from "@/app/[locale]/(app)/(dashboard)/organizations/[slug]/location/UpdateLocationDialog/definitions";
import AddressFields from "@/app/[locale]/(app)/(dashboard)/organizations/AddressFields";

const CREATE_ORGANIZATION_AVATAR_KEY = "create-organization-avatar";

interface CreateOrganizationDialogProps {
  mutate: () => void;
}

const CreateOrganizationDialog = ({
  mutate,
}: CreateOrganizationDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);
  const logo = useUploadAvatarSrc(CREATE_ORGANIZATION_AVATAR_KEY);

  const tOrganizations = useTranslations("organizations");

  const createOrganizationFormSchema = useCreateOrganizationFormSchema();
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<CreateOrganizationForm>({
    defaultValues: {
      comingSoon: true,
      name: "",
      slug: "",
    },
    resolver: zodResolver(createOrganizationFormSchema),
  });

  const comingSoon = useWatch({ control, name: "comingSoon" });

  const locationFormSchema = useUpdateLocationFormSchema();
  const {
    control: locationControl,
    formState: { errors: locationErrors },
    getValues: getLocationValues,
    handleSubmit: handleLocationSubmit,
    register: registerLocation,
    setValue: setLocationValue,
  } = useForm<UpdateLocationForm>({
    defaultValues: {
      addressCountry: "",
      addressLocality: "",
      addressRegion: "",
      extendedAddress: "",
      postalCode: "",
      streetAddress: "",
      hasMap: "",
      openingHours: "",
      telephone: "",
    },
    resolver: zodResolver(locationFormSchema),
  });

  const onSubmitHandler = async (
    { comingSoon, name, slug }: CreateOrganizationForm,
    {
      addressCountry,
      addressLocality,
      addressRegion,
      extendedAddress,
      postalCode,
      streetAddress,
    }: UpdateLocationForm,
  ) => {
    setDialog({ confirmLoading: true });

    let uploadedLogo: string | null;
    try {
      uploadedLogo =
        logo && (await uploadImage("/api/images/organization", logo));
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
      return;
    }

    await authClient.organization.create(
      {
        logo: uploadedLogo,
        name,
        slug,
        addressCountry,
        addressLocality,
        addressRegion,
        extendedAddress,
        postalCode,
        streetAddress,
      },
      {
        onError: ({ error: { message } }) => {
          enqueueSnackbar(message, { variant: "error" });

          setDialog({ confirmLoading: false });
        },
        onRequest: () => setDialog({ confirmLoading: true }),
        onSuccess: async () => {
          if (comingSoon)
            try {
              await fetcher(`/api/organizations/${slug}/opening`, {
                body: JSON.stringify({
                  comingSoon,
                  openingDate: null,
                } satisfies UpdateOrganizationOpeningDto),
                headers: { "Content-Type": "application/json" },
                method: "PATCH",
              });
            } catch (error) {
              enqueueSnackbar(getErrorMessage(error), { variant: "error" });
            }

          const message = tOrganizations("actions.createOrganization.success", {
            name,
          });
          enqueueSnackbar(message, { variant: "success" });

          closeDialog();

          mutate();
        },
      },
    );
  };

  const onSubmit = async (event: BaseSyntheticEvent) => {
    let location: UpdateLocationForm | undefined;
    await handleLocationSubmit((values) => {
      location = values;
    })(event);

    await handleSubmit(async (values) => {
      if (location) await onSubmitHandler(values, location);
    })(event);
  };

  return (
    <FormBox id="create-organization-form" onSubmit={onSubmit}>
      <UploadAvatars uploadKey={CREATE_ORGANIZATION_AVATAR_KEY} />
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
      <FormControl>
        <FormControlLabel
          control={
            <Switch
              checked={comingSoon}
              onChange={(_event, checked) => setValue("comingSoon", checked)}
            />
          }
          label={tOrganizations("opening.comingSoon.label")}
        />
        <FormHelperText>
          {tOrganizations("opening.comingSoon.hint")}
        </FormHelperText>
      </FormControl>
      <Divider flexItem>
        <Chip label={tOrganizations("address.label")} size="small" />
      </Divider>
      <AddressFields
        control={locationControl}
        errors={locationErrors}
        getValues={getLocationValues}
        register={registerLocation}
        setValue={setLocationValue}
      />
    </FormBox>
  );
};

export default CreateOrganizationDialog;
