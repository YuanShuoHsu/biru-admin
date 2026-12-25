"use client";

import { type CountryCode, parsePhoneNumberWithError } from "libphonenumber-js";
import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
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
import { fetcher } from "@/utils/fetcher";

export const WAITLIST_TICKET_FORM_ID = "waitlist-ticket-form";

interface WaitlistTicketDialogProps {
  groups: WaitlistGroup[];
  mutate: () => void;
  organizationSlug: string;
  ticket: WaitlistTicketListItem;
}

const WaitlistTicketDialog = ({
  groups,
  mutate,
  organizationSlug,
  ticket,
}: WaitlistTicketDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");
  const tWaitlist = useTranslations("waitlist");

  const waitlistTicketFormSchema = useWaitlistTicketFormSchema();

  const phoneDefaults = getPhoneDefaults(ticket.phoneNumber, locale);

  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<WaitlistTicketForm>({
    defaultValues: {
      countryCode: phoneDefaults.countryCode || "",
      email: ticket.email || "",
      lang: ticket.lang ?? locale,
      name: ticket.name || "",
      partySize: String(ticket.partySize),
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
  const isRegrouped = !!group && group.prefix !== ticket.prefix;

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
        `/api/organizations/${organizationSlug}/waitlist/tickets/${ticket.id}`,
        {
          body: JSON.stringify({
            email: email || undefined,
            ...((dirtyFields.email || dirtyFields.lang) && { lang }),
            name,
            partySize: Number(partySize),
            phoneNumber: parsePhoneNumberWithError(
              telephone,
              countryCode as CountryCode,
            ).number,
          } satisfies StaffWaitlistTicketDto),
          headers: { "Content-Type": "application/json" },
          method: "PATCH",
        },
      );

      enqueueSnackbar(
        saved.ticketNumber === ticket.ticketNumber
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

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={WAITLIST_TICKET_FORM_ID} onSubmit={onSubmit}>
      <TextField
        {...register("partySize")}
        error={!!errors.partySize}
        fullWidth
        helperText={errors.partySize?.message}
        label={tWaitlist("edit.partySize.label")}
        required
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: (selected) =>
              selected ? (
                tWaitlist("edit.partySize.value", { count: Number(selected) })
              ) : (
                <em>{tWaitlist("edit.partySize.placeholder")}</em>
              ),
          },
        }}
        value={partySize}
      >
        {Array.from({ length: maxPartySize }, (_, index) => index + 1).map(
          (count) => (
            <MenuItem key={count} value={String(count)}>
              {tWaitlist("edit.partySize.value", { count })}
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
        helperText={errors.lang?.message ?? tWaitlist("edit.lang.helperText")}
        label={tWaitlist("edit.lang.label")}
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
