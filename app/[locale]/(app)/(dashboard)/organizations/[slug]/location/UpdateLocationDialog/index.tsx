"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";
import { useSWRConfig } from "swr";

import {
  useUpdateLocationFormSchema,
  type UpdateLocationForm,
} from "./definitions";

import FormBox from "@/components/FormBox";
import { useSpecialHoursAffectedPreview } from "@/components/SpecialHoursAffectedAlert";

import { zodResolver } from "@hookform/resolvers/zod";

import { authClient } from "@/lib/auth-client";

import { Chip, Divider } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import AddressFields from "@/app/[locale]/(app)/(dashboard)/organizations/AddressFields";
import LocalBusinessFields from "@/app/[locale]/(app)/(dashboard)/organizations/LocalBusinessFields";

import type { Organization, SpecialHoursAffected } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ADDRESS_FIELDS = [
  "addressCountry",
  "addressLocality",
  "addressRegion",
  "extendedAddress",
  "postalCode",
  "streetAddress",
] as const;

// 電話欄開啟時會自動套用格式，dirtyFields 會把沒改過的電話當成改過
const toDigits = (telephone?: string | null) =>
  telephone?.replace(/\D/g, "") ?? "";

interface UpdateLocationDialogProps {
  onUpdated: (organization: Partial<Organization>) => void;
  organization: Organization;
}

const UpdateLocationDialog = ({
  onUpdated,
  organization,
}: UpdateLocationDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const { mutate: mutateKey } = useSWRConfig();

  const { affectedUrl, openPreview } = useSpecialHoursAffectedPreview(
    organization.slug,
  );

  const tOrganizations = useTranslations("organizations");

  const updateLocationFormSchema = useUpdateLocationFormSchema();
  const {
    control,
    formState: { dirtyFields, errors },
    getValues,
    handleSubmit,
    register,
    setValue,
  } = useForm<UpdateLocationForm>({
    defaultValues: {
      addressCountry: organization.addressCountry || "",
      addressLocality: organization.addressLocality || "",
      addressRegion: organization.addressRegion || "",
      extendedAddress: organization.extendedAddress || "",
      postalCode: organization.postalCode || "",
      streetAddress: organization.streetAddress || "",
      hasMap: organization.hasMap || "",
      openingHours: organization.openingHours || "",
      telephone: organization.telephone || "",
    },
    resolver: zodResolver(updateLocationFormSchema),
  });

  const previewAffected = async () => {
    try {
      const affected = await mutateKey<SpecialHoursAffected>(
        affectedUrl,
        fetcher<SpecialHoursAffected>(affectedUrl),
        { revalidate: false },
      );

      return (
        !!affected && openPreview(affected, () => void mutateKey(affectedUrl))
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      return false;
    }
  };

  const onSubmitHandler = async ({
    hasMap,
    openingHours,
    telephone,
    ...address
  }: UpdateLocationForm) => {
    const changes = {
      ...(ADDRESS_FIELDS.some((field) => dirtyFields[field]) && address),
      ...(dirtyFields.hasMap && { hasMap }),
      ...(dirtyFields.openingHours && { openingHours }),
      ...(toDigits(telephone) !== toDigits(organization.telephone) && {
        telephone,
      }),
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
        onSuccess: async ({ data }) => {
          const message = tOrganizations(
            "location.actions.updateLocation.success",
            { name: organization.name },
          );
          enqueueSnackbar(message, { variant: "success" });

          onUpdated(data);

          if (!dirtyFields.openingHours || !(await previewAffected()))
            closeDialog();
        },
      },
    );
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="update-location-form" onSubmit={onSubmit}>
      <Divider flexItem>
        <Chip label={tOrganizations("address.label")} size="small" />
      </Divider>
      <AddressFields
        control={control}
        errors={errors}
        getValues={getValues}
        register={register}
        setValue={setValue}
      />
      <Divider flexItem>
        <Chip label={tOrganizations("localBusiness.label")} size="small" />
      </Divider>
      <LocalBusinessFields
        control={control}
        errors={errors}
        register={register}
        setValue={setValue}
      />
    </FormBox>
  );
};

export default UpdateLocationDialog;
