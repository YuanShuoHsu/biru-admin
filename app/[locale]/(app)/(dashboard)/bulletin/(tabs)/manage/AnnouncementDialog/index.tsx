"use client";

import type { Dayjs } from "dayjs";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type AnnouncementForm,
  useAnnouncementFormSchema,
} from "./definitions";

import {
  DATE_FORMAT,
  storeToday,
  toStoreDate,
} from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import CheckboxesGroup from "@/components/CheckboxesGroup";
import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  FormControlLabel,
  FormHelperText,
  Switch,
  TextField,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  Announcement,
  AnnouncementTeam,
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from "@/types/bulletin";

import {
  getAnnouncementsUrl,
  getEditableAnnouncementUrl,
} from "@/utils/bulletin";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const ANNOUNCEMENT_FORM_ID = "announcement-form";

interface AnnouncementDialogProps {
  announcement?: Announcement;
  canSendToAllStores: boolean;
  mutate: () => Promise<unknown>;
  organizationSlug: string;
  teams: AnnouncementTeam[];
}

const AnnouncementDialog = ({
  announcement,
  canSendToAllStores,
  mutate,
  organizationSlug,
  teams,
}: AnnouncementDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tBulletin = useTranslations("bulletin.manage");

  const announcementFormSchema = useAnnouncementFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<AnnouncementForm>({
    defaultValues: {
      allStores: announcement?.isBrandWide ?? false,
      content: announcement?.content ?? "",
      endsOn: announcement?.endsOn ?? "",
      requestReread: false,
      requiresRead: announcement?.requiresRead ?? true,
      startsOn: announcement?.startsOn ?? storeToday().format(DATE_FORMAT),
      teamIds: announcement?.teamIds ?? [],
      title: announcement?.title ?? "",
    },
    resolver: zodResolver(announcementFormSchema),
  });

  const [allStores, endsOn, requestReread, requiresRead, startsOn, teamIds] =
    useWatch({
      control,
      name: [
        "allStores",
        "endsOn",
        "requestReread",
        "requiresRead",
        "startsOn",
        "teamIds",
      ],
    });

  const teamOptions = [
    ...teams,
    ...(announcement?.teamIds ?? [])
      .filter((teamId) => !teams.some(({ id }) => id === teamId))
      .map((id) => ({ id, name: tBulletin("audience.deletedTeam") })),
  ];

  const onSubmitHandler = async ({
    allStores,
    endsOn,
    requestReread,
    teamIds,
    ...values
  }: AnnouncementForm) => {
    const dto = {
      ...values,
      endsOn: endsOn || null,
      ...(!allStores && { teamIds }),
    } satisfies CreateAnnouncementDto;

    try {
      setDialog({ confirmLoading: true });

      await fetcher(
        announcement
          ? getEditableAnnouncementUrl(organizationSlug, announcement)
          : allStores
            ? "/api/announcements"
            : getAnnouncementsUrl(organizationSlug),
        {
          body: JSON.stringify(
            announcement
              ? ({
                  ...dto,
                  requestReread: values.requiresRead && requestReread,
                } satisfies UpdateAnnouncementDto)
              : dto,
          ),
          headers: { "Content-Type": "application/json" },
          method: announcement ? "PATCH" : "POST",
        },
      );

      enqueueSnackbar(
        tBulletin(announcement ? "update.success" : "create.success"),
        { variant: "success" },
      );

      closeDialog();

      await mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  const handleDateChange =
    (field: "endsOn" | "startsOn") => (value: Dayjs | null) =>
      setValue(field, value?.isValid() ? value.format(DATE_FORMAT) : "", {
        shouldValidate: isSubmitted,
      });

  return (
    <FormBox id={ANNOUNCEMENT_FORM_ID} onSubmit={onSubmit}>
      <TextField
        error={!!errors.title}
        fullWidth
        helperText={errors.title?.message}
        label={tBulletin("title")}
        required
        {...register("title")}
      />
      <TextField
        error={!!errors.content}
        fullWidth
        helperText={errors.content?.message ?? tBulletin("contentHint")}
        label={tBulletin("content")}
        minRows={5}
        multiline
        required
        {...register("content")}
      />
      {canSendToAllStores && !announcement && (
        <FormControlLabel
          control={
            <Switch
              checked={allStores}
              onChange={(_event, checked) => setValue("allStores", checked)}
            />
          }
          label={tBulletin("sendToAllStores")}
        />
      )}
      {!allStores && !!teamOptions.length && (
        <CheckboxesGroup
          helperText={tBulletin("audience.hint")}
          label={tBulletin("audience.label")}
          onChange={(_event, value) => setValue("teamIds", value)}
          options={teamOptions.map(({ id, name }) => ({
            children: null,
            label: name,
            value: id,
          }))}
          value={teamIds}
        />
      )}
      <DatePicker
        label={tBulletin("startsOn")}
        onChange={handleDateChange("startsOn")}
        slotProps={{
          textField: {
            error: !!errors.startsOn,
            fullWidth: true,
            helperText: errors.startsOn?.message,
            required: true,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={startsOn ? toStoreDate(startsOn) : null}
      />
      <DatePicker
        label={tBulletin("endsOn")}
        onChange={handleDateChange("endsOn")}
        slotProps={{
          field: { clearable: true },
          textField: {
            error: !!errors.endsOn,
            fullWidth: true,
            helperText: errors.endsOn?.message ?? tBulletin("endsOnHint"),
            required: !requiresRead,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={endsOn ? toStoreDate(endsOn) : null}
      />
      <div>
        <FormControlLabel
          control={
            <Switch
              checked={requiresRead}
              onChange={(_event, checked) =>
                setValue("requiresRead", checked, {
                  shouldValidate: isSubmitted,
                })
              }
            />
          }
          label={tBulletin("requiresRead")}
        />
        <FormHelperText>{tBulletin("notConsent")}</FormHelperText>
      </div>
      {announcement?.requiresRead && requiresRead && (
        <div>
          <FormControlLabel
            control={
              <Switch
                checked={requestReread}
                onChange={(_event, checked) =>
                  setValue("requestReread", checked)
                }
              />
            }
            label={tBulletin("requestReread")}
          />
          <FormHelperText>{tBulletin("requestRereadHint")}</FormHelperText>
        </div>
      )}
    </FormBox>
  );
};

export default AnnouncementDialog;
