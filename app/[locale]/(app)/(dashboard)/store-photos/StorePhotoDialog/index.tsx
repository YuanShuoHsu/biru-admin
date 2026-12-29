"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type StorePhotoForm, useStorePhotoFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import MediaUpload from "@/components/MediaUpload";

import { MAX_VIDEO_SECONDS } from "@/constants/catalog";

import { zodResolver } from "@hookform/resolvers/zod";

import { FormControlLabel, Switch } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { StorePhoto, UpdateStorePhotoDto } from "@/types/storePhotos";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { toLocalizedFormValue } from "@/utils/locale";
import { toSingleMedia, uploadSingleMedia } from "@/utils/singleMedia";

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

  const storePhotoFormSchema = useStorePhotoFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<StorePhotoForm>({
    defaultValues: {
      alt: toLocalizedFormValue(storePhoto?.alt),
      isActive: storePhoto?.isActive ?? true,
      media: toSingleMedia(storePhoto),
    },
    resolver: zodResolver(storePhotoFormSchema),
  });

  const altValue = useWatch({ control, name: "alt" });
  const isActive = useWatch({ control, name: "isActive" });
  const media = useWatch({ control, name: "media" });

  const onSubmitHandler = async ({ alt, isActive, media }: StorePhotoForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        ...((!storePhoto || dirtyFields.alt) && { alt }),
        ...((!storePhoto || dirtyFields.isActive) && { isActive }),
        ...(await uploadSingleMedia("storePhoto", media, storePhoto)),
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
      <MediaUpload
        aspectRatio="4/3"
        error={errors.media?.message}
        helperText={tStorePhotos("image.helperText", {
          maxSeconds: MAX_VIDEO_SECONDS,
        })}
        onChange={(value) =>
          setValue("media", value, { shouldValidate: isSubmitted })
        }
        single
        value={media}
      />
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
