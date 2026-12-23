"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type StorePhotoForm, useStorePhotoFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import UploadAvatars from "@/components/UploadAvatars";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import {
  FormControl,
  FormControlLabel,
  FormHelperText,
  Switch,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { StorePhoto, UpdateStorePhotoDto } from "@/types/storePhotos";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { uploadImage } from "@/utils/images";
import { toLocalizedFormValue } from "@/utils/locale";

const StyledFormControlLabel = styled(FormControlLabel)({
  alignSelf: "flex-start",
});

interface StorePhotoDialogProps {
  mutate: () => void;
  storePhoto: StorePhoto | null;
}

const StorePhotoDialog = ({ mutate, storePhoto }: StorePhotoDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tStorePhotos = useTranslations("storePhotos");

  const uploadKey = storePhoto
    ? `update-store-photo-image-${storePhoto.id}`
    : "create-store-photo-image";
  const imageSrc = useUploadAvatarSrc(uploadKey, storePhoto?.imageUrl);

  const storePhotoFormSchema = useStorePhotoFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<StorePhotoForm>({
    defaultValues: {
      alt: toLocalizedFormValue(storePhoto?.alt),
      image: imageSrc ?? "",
      isActive: storePhoto?.isActive ?? true,
    },
    resolver: zodResolver(storePhotoFormSchema),
  });

  const altValue = useWatch({ control, name: "alt" });
  const isActive = useWatch({ control, name: "isActive" });

  const onSubmitHandler = async ({ alt, image, isActive }: StorePhotoForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        ...((!storePhoto || dirtyFields.alt) && { alt }),
        ...((!storePhoto || dirtyFields.isActive) && { isActive }),
        ...(image !== storePhoto?.imageUrl && {
          image: await uploadImage("/api/images/storePhoto", image),
        }),
      } satisfies UpdateStorePhotoDto;

      if (!Object.keys(body).length) {
        closeDialog();

        return;
      }

      await fetcher(
        storePhoto ? `/api/store-photos/${storePhoto.id}` : "/api/store-photos",
        {
          method: storePhoto ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );

      enqueueSnackbar(
        tStorePhotos(
          storePhoto
            ? "actions.updateStorePhoto.success"
            : "actions.createStorePhoto.success",
        ),
        { variant: "success" },
      );

      closeDialog();
      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="store-photo-form" noValidate onSubmit={onSubmit}>
      <FormControl error={!!errors.image}>
        <UploadAvatars
          aspectRatio="4/3"
          fullWidth
          highQuality
          initialSrc={storePhoto?.imageUrl}
          onChange={(src) =>
            setValue("image", src ?? "", { shouldValidate: isSubmitted })
          }
          shape="square"
          uploadKey={uploadKey}
        />
        <FormHelperText>
          {errors.image?.message ?? tStorePhotos("image.helperText")}
        </FormHelperText>
      </FormControl>
      <LocalizedTextFields
        fields={(lang) => [
          {
            error: !!errors.alt?.[lang],
            fullWidth: true,
            helperText:
              errors.alt?.[lang]?.message ?? tStorePhotos("alt.helperText"),
            label: tStorePhotos("alt.label"),
            onChange: (event) =>
              setValue(
                "alt",
                { ...altValue, [lang]: event.target.value },
                { shouldDirty: true, shouldValidate: isSubmitted },
              ),
            placeholder: tStorePhotos("alt.placeholder"),
            required: true,
            value: altValue?.[lang] || "",
          },
        ]}
      />
      <StyledFormControlLabel
        control={
          <Switch
            checked={isActive}
            onChange={(_, checked) =>
              setValue("isActive", checked, { shouldDirty: true })
            }
          />
        }
        label={tStorePhotos("isActive.label")}
      />
    </FormBox>
  );
};

export default StorePhotoDialog;
