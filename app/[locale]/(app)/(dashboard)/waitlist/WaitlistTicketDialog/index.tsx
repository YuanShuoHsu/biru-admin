"use client";

import { type CountryCode, parsePhoneNumberWithError } from "libphonenumber-js";
import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type WaitlistTicketForm,
  useWaitlistTicketFormSchema,
} from "./definitions";

import CountryAutocomplete from "@/components/CountryAutocomplete";
import FormBox from "@/components/FormBox";
import TextMaskCustom from "@/components/TextMaskCustom";

import { zodResolver } from "@hookform/resolvers/zod";

import { Alert, Grid, MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { staffWaitlistTicketDtoLangValues } from "@/types/api";
import type {
  StaffWaitlistTicketDto,
  WaitlistGroup,
  WaitlistTicketListItem,
  WaitlistTicketResponse,
} from "@/types/waitlist";

import { getPhoneDefaults, getPhoneFormatting } from "@/utils/countries";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";

export const WAITLIST_TICKET_FORM_ID = "waitlist-ticket-form";

interface WaitlistTicketDialogProps {
  groups: WaitlistGroup[];
  mutate: () => void;
  organizationSlug: string;
  ticket?: WaitlistTicketListItem;
  unavailable?: "closed" | "cutoff" | null;
}

const WaitlistTicketDialog = ({
  groups,
  mutate,
  organizationSlug,
  ticket,
  unavailable,
}: WaitlistTicketDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");
  const tWaitlist = useTranslations("waitlist");

  const waitlistTicketFormSchema = useWaitlistTicketFormSchema();

  const phoneDefaults = getPhoneDefaults(ticket?.phoneNumber, locale);

  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<WaitlistTicketForm>({
    defaultValues: {
      countryCode: phoneDefaults.countryCode || "",
      email: ticket?.email || "",
      lang: ticket?.lang ?? locale,
      name: ticket?.name || "",
      partySize: ticket ? String(ticket.partySize) : "",
      telephone: phoneDefaults.telephone,
    },
    resolver: zodResolver(waitlistTicketFormSchema),
  });

  const [countryCode, lang, partySize, telephone] = useWatch({
    control,
    name: ["countryCode", "lang", "partySize", "telephone"],
  });

  const { mask, placeholder } = getPhoneFormatting(countryCode);

  const maxPartySize = Math.max(
    ...groups.map(({ maxPartySize }) => maxPartySize),
  );
  const group = groups.find(
    ({ maxPartySize, minPartySize }) =>
      minPartySize <= Number(partySize) && Number(partySize) <= maxPartySize,
  );
  const isRegrouped = !!ticket && !!group && group.prefix !== ticket.prefix;

  const onSubmitHandler = async ({
    countryCode,
    email,
    lang,
    name,
    partySize,
    telephone,
  }: WaitlistTicketForm) => {
    try {
      setDialog({ confirmLoading: true });

      const saved = await fetcher<WaitlistTicketResponse>(
        ticket
          ? `/api/organizations/${organizationSlug}/waitlist/tickets/${ticket.id}`
          : `/api/organizations/${organizationSlug}/waitlist/tickets/admin`,
        {
          body: JSON.stringify({
            email: email || undefined,
            ...((!ticket || dirtyFields.email || dirtyFields.lang) && {
              lang,
            }),
            name,
            partySize: Number(partySize),
            phoneNumber: parsePhoneNumberWithError(
              telephone,
              countryCode as CountryCode,
            ).number,
          } satisfies StaffWaitlistTicketDto),
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey,
          },
          method: ticket ? "PATCH" : "POST",
        },
      );

      enqueueSnackbar(
        !ticket
          ? tWaitlist("add.success", { ticketNumber: saved.ticketNumber })
          : saved.ticketNumber === ticket.ticketNumber
            ? tWaitlist("edit.success", { ticketNumber: saved.ticketNumber })
            : tWaitlist("edit.renumbered", {
                from: ticket.ticketNumber,
                to: saved.ticketNumber,
              }),
        { variant: "success" },
      );

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      if ((error as FetchError).info?.code === "waitlistIdempotencyConflict") {
        closeDialog();

        mutate();
      } else setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={WAITLIST_TICKET_FORM_ID} onSubmit={onSubmit}>
      {unavailable && (
        <Alert severity="info">
          {tWaitlist(`add.unavailable.${unavailable}`)}
        </Alert>
      )}
      <TextField
        {...register("partySize")}
        error={!!errors.partySize}
        fullWidth
        helperText={errors.partySize?.message}
        label={tWaitlist("add.partySize.label")}
        required
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: (selected) =>
              selected ? (
                tWaitlist("add.partySize.value", { count: Number(selected) })
              ) : (
                <em>{tWaitlist("add.partySize.placeholder")}</em>
              ),
          },
        }}
        value={partySize}
      >
        {Array.from({ length: maxPartySize }, (_, index) => index + 1).map(
          (count) => (
            <MenuItem key={count} value={String(count)}>
              {tWaitlist("add.partySize.value", { count })}
            </MenuItem>
          ),
        )}
      </TextField>
      {isRegrouped && (
        <Alert severity="warning">
          {tWaitlist(
            ticket.status === "called"
              ? "edit.regroup.called"
              : "edit.regroup.waiting",
            { prefix: group.prefix, ticketNumber: ticket.ticketNumber },
          )}
        </Alert>
      )}
      <TextField
        error={!!errors.name}
        fullWidth
        helperText={errors.name?.message}
        label={tOrder("checkout.customer.name.label")}
        placeholder={tOrder("checkout.customer.name.placeholder")}
        required
        {...register("name")}
      />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <CountryAutocomplete
            error={!!errors.countryCode}
            helperText={errors.countryCode?.message}
            label={tOrder("checkout.customer.countryCode.label")}
            placeholder={tOrder("checkout.customer.countryCode.placeholder")}
            required
            value={countryCode}
            {...register("countryCode")}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            {...register("telephone")}
            error={!!errors.telephone}
            fullWidth
            helperText={errors.telephone?.message}
            label={tOrder("checkout.customer.telephone.label")}
            onChange={(e) =>
              setValue("telephone", e.target.value, {
                shouldValidate: isSubmitted,
              })
            }
            required
            slotProps={{
              input: {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                inputComponent: TextMaskCustom as any,
                inputProps: { mask, placeholder },
              },
            }}
            type="tel"
            value={telephone}
          />
        </Grid>
      </Grid>
      <TextField
        error={!!errors.email}
        fullWidth
        helperText={errors.email?.message}
        label={`${tOrder("checkout.customer.email.label")} ${tCommon("optional")}`}
        placeholder={tOrder("checkout.customer.email.placeholder")}
        type="email"
        {...register("email")}
      />
      <TextField
        {...register("lang")}
        error={!!errors.lang}
        fullWidth
        helperText={errors.lang?.message ?? tWaitlist("add.lang.helperText")}
        label={tWaitlist("add.lang.label")}
        required
        select
        value={lang}
      >
        {staffWaitlistTicketDtoLangValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tCommon(`locales.${value}`)}
          </MenuItem>
        ))}
      </TextField>
    </FormBox>
  );
};

export default WaitlistTicketDialog;
