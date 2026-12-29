"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type IncidentForm, useIncidentFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { FormControlLabel, Switch, TextField } from "@mui/material";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { IngredientIncident } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const INCIDENT_FORM_ID = "ingredient-incident-form";

interface IncidentDialogProps {
  incident?: IngredientIncident;
  lotId?: string;
  mutate?: () => Promise<unknown>;
  orderId?: string;
  organizationSlug: string;
}

const IncidentDialog = ({
  incident,
  lotId,
  mutate,
  orderId,
  organizationSlug,
}: IncidentDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tInventory = useTranslations("inventory");

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<IncidentForm>({
    defaultValues: {
      action: incident?.action ?? "",
      discoveredAt: incident?.discoveredAt ?? dayjs().toISOString(),
      reason: incident?.reason ?? "",
      resolved: !!incident?.resolvedAt,
    },
    resolver: zodResolver(useIncidentFormSchema(!!incident?.action)),
  });

  const [discoveredAt, resolved] = useWatch({
    control,
    name: ["discoveredAt", "resolved"],
  });

  const onSubmitHandler = async ({
    action,
    discoveredAt,
    reason,
    resolved,
  }: IncidentForm) => {
    try {
      setDialog({ confirmLoading: true });

      if (incident)
        await apiClient.PATCH(
          "/api/organizations/{organizationSlug}/ingredient-incidents/{incidentId}",
          {
            params: { path: { incidentId: incident.id, organizationSlug } },
            body: {
              ...(action && { action }),
              discoveredAt,
              reason,
              resolved,
            },
          },
        );
      else
        await apiClient.POST(
          "/api/organizations/{organizationSlug}/ingredient-incidents",
          {
            params: { path: { organizationSlug } },
            body: { discoveredAt, lotId, orderId, reason },
          },
        );

      enqueueSnackbar(
        tInventory(
          incident
            ? "incidents.actions.update.success"
            : "incidents.actions.create.success",
        ),
        { variant: "success" },
      );

      closeDialog();

      void mutate?.();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={INCIDENT_FORM_ID} onSubmit={onSubmit}>
      <DateTimePicker
        disableFuture
        label={tInventory("incidents.discoveredAt.label")}
        onChange={(date) =>
          setValue("discoveredAt", date?.isValid() ? date.toISOString() : "", {
            shouldValidate: isSubmitted,
          })
        }
        slotProps={{
          textField: {
            error: !!errors.discoveredAt,
            fullWidth: true,
            helperText: errors.discoveredAt?.message,
            required: true,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={discoveredAt ? dayjs(discoveredAt) : null}
      />
      <TextField
        error={!!errors.reason}
        fullWidth
        helperText={errors.reason?.message}
        label={tInventory("incidents.reason.label")}
        minRows={3}
        multiline
        required
        {...register("reason")}
      />
      {incident && (
        <>
          <TextField
            error={!!errors.action}
            fullWidth
            helperText={
              errors.action?.message ??
              tInventory("incidents.action.helperText")
            }
            label={tInventory("incidents.action.label")}
            minRows={3}
            multiline
            required={resolved}
            {...register("action")}
          />
          <FormControlLabel
            control={
              <Switch
                checked={resolved}
                onChange={(_event, checked) =>
                  setValue("resolved", checked, { shouldValidate: isSubmitted })
                }
              />
            }
            label={tInventory("incidents.resolved")}
          />
        </>
      )}
    </FormBox>
  );
};

export default IncidentDialog;
