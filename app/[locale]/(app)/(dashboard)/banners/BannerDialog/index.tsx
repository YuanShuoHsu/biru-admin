"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type BannerForm, useBannerFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import UploadAvatars from "@/components/UploadAvatars";

import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid,
  Switch,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Banner, UpdateBannerDto } from "@/types/banners";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { uploadImage } from "@/utils/images";
import { toLocalizedFormValue } from "@/utils/locale";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const StyledFormControlLabel = styled(FormControlLabel)({
  alignSelf: "flex-start",
});

interface BannerDialogProps {
  banner: Banner | null;
  mutate: () => void;
}

const BannerDialog = ({ banner, mutate }: BannerDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tBanners = useTranslations("banners");
  const tCommon = useTranslations("common");

  const uploadKey = banner
    ? `update-banner-image-${banner.id}`
    : "create-banner-image";
  const imageSrc = useUploadAvatarSrc(uploadKey, banner?.imageUrl);

  const bannerFormSchema = useBannerFormSchema();

  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<BannerForm>({
    defaultValues: {
      alt: toLocalizedFormValue(banner?.alt),
      endsAt: banner?.endsAt ?? "",
      image: imageSrc ?? "",
      isActive: banner?.isActive ?? true,
      startsAt: banner?.startsAt ?? "",
      url: banner?.url ?? "",
    },
    resolver: zodResolver(bannerFormSchema),
  });

  const [alt, endsAt, isActive, startsAt] = useWatch({
    control,
    name: ["alt", "endsAt", "isActive", "startsAt"],
  });

  const startsAtDate = useMemo(
    () => (startsAt ? dayjs(startsAt) : null),
    [startsAt],
  );
  const endsAtDate = useMemo(() => (endsAt ? dayjs(endsAt) : null), [endsAt]);

  const onSubmitHandler = async ({
    alt,
    endsAt,
    image,
    isActive,
    startsAt,
    url,
  }: BannerForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        ...((!banner || dirtyFields.alt) && { alt }),
        ...((!banner || dirtyFields.endsAt) && { endsAt: endsAt || null }),
        ...((!banner || dirtyFields.isActive) && { isActive }),
        ...((!banner || dirtyFields.startsAt) && {
          startsAt: startsAt || null,
        }),
        ...((!banner || dirtyFields.url) && { url: url || null }),
        ...(image !== banner?.imageUrl && {
          image: await uploadImage("/api/images/banner", image),
        }),
      } satisfies UpdateBannerDto;

      if (!Object.keys(body).length) {
        closeDialog();

        return;
      }

      await fetcher(banner ? `/api/banners/${banner.id}` : "/api/banners", {
        method: banner ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      enqueueSnackbar(
        tBanners(
          banner
            ? "actions.updateBanner.success"
            : "actions.createBanner.success",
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
    <FormBox id="banner-form" onSubmit={onSubmit}>
      <FormControl error={!!errors.image}>
        <UploadAvatars
          aspectRatio="16/9"
          fullWidth
          highQuality
          initialSrc={banner?.imageUrl}
          onChange={(src) =>
            setValue("image", src ?? "", { shouldValidate: isSubmitted })
          }
          shape="square"
          uploadKey={uploadKey}
        />
        <FormHelperText>
          {errors.image?.message ?? tBanners("image.helperText")}
        </FormHelperText>
      </FormControl>
      <StyledFormControlLabel
        control={
          <Switch
            checked={isActive}
            onChange={(_, checked) =>
              setValue("isActive", checked, { shouldDirty: true })
            }
          />
        }
        label={tBanners("isActive.label")}
      />
      <LocalizedTextFields
        fields={(lang) => [
          {
            error: !!errors.alt?.[lang],
            fullWidth: true,
            helperText:
              errors.alt?.[lang]?.message ?? tBanners("alt.helperText"),
            label: `${tBanners("alt.label")} ${tCommon("optional")}`,
            onChange: (event) =>
              setValue(
                "alt",
                { ...alt, [lang]: event.target.value },
                { shouldDirty: true, shouldValidate: isSubmitted },
              ),
            value: alt[lang] || "",
          },
        ]}
      />
      <TextField
        error={!!errors.url}
        fullWidth
        helperText={errors.url?.message ?? tBanners("url.helperText")}
        label={`${tBanners("url.label")} ${tCommon("optional")}`}
        placeholder="/order"
        slotProps={{ htmlInput: { maxLength: 2048 } }}
        {...register("url")}
      />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DateTimePicker
            label={`${tBanners("startsAt")} ${tCommon("optional")}`}
            maxDateTime={endsAtDate?.isValid() ? endsAtDate : undefined}
            onChange={(date) =>
              setValue(
                "startsAt",
                !date
                  ? ""
                  : date.isValid()
                    ? date.startOf("minute").toISOString()
                    : "Invalid Date",
                {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                },
              )
            }
            slotProps={{
              field: { clearable: true },
              textField: {
                error: !!errors.startsAt,
                fullWidth: true,
                helperText: errors.startsAt?.message,
              },
            }}
            timezone={PLATFORM_TIMEZONE}
            value={startsAtDate}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DateTimePicker
            label={`${tBanners("endsAt")} ${tCommon("optional")}`}
            minDateTime={startsAtDate?.isValid() ? startsAtDate : undefined}
            onChange={(date) =>
              setValue(
                "endsAt",
                !date
                  ? ""
                  : date.isValid()
                    ? date.startOf("minute").toISOString()
                    : "Invalid Date",
                {
                  shouldDirty: true,
                  shouldValidate: isSubmitted,
                },
              )
            }
            slotProps={{
              field: { clearable: true },
              textField: {
                error: !!errors.endsAt,
                fullWidth: true,
                helperText: errors.endsAt?.message,
              },
            }}
            timezone={PLATFORM_TIMEZONE}
            value={endsAtDate}
          />
        </Grid>
      </Grid>
    </FormBox>
  );
};

export default BannerDialog;
