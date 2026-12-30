"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import {
  type MoveReservationForm,
  useMoveReservationFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import TableNumbersField from "@/components/TableNumbersField";

import { useTablesLabel } from "@/hooks/useTablesLabel";

import { zodResolver } from "@hookform/resolvers/zod";

import { Alert, DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AdminReservation,
  MoveReservationDto,
  ReservedTable,
} from "@/types/reservations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getReservationsUrl, getReservedTablesUrl } from "@/utils/reservations";

export const MOVE_RESERVATION_FORM_ID = "move-reservation-form";

interface MoveReservationDialogProps {
  onMoved: () => void;
  organizationSlug: string;
  reservation: AdminReservation;
  reservations: AdminReservation[];
}

const MoveReservationDialog = ({
  onMoved,
  organizationSlug,
  reservation: {
    endAt,
    id,
    name,
    partySize,
    startAt,
    status,
    tableNumbers: currentTableNumbers,
  },
  reservations,
}: MoveReservationDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tablesLabel = useTablesLabel();

  const tReservations = useTranslations("reservations");

  const moveReservationFormSchema = useMoveReservationFormSchema();

  const { data: tables = [] } = useSWR<ReservedTable[]>(
    getReservedTablesUrl(organizationSlug),
  );

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<MoveReservationForm>({
    defaultValues: { tableNumbers: currentTableNumbers },
    resolver: zodResolver(moveReservationFormSchema),
  });

  const tableNumbers = useWatch({ control, name: "tableNumbers" });

  const takenTableNumbers = new Set(
    reservations
      .filter(
        (other) =>
          other.id !== id &&
          !other.departedAt &&
          (other.status === "booked" || other.status === "seated") &&
          new Date(other.startAt) < new Date(endAt) &&
          new Date(other.endAt) > new Date(startAt),
      )
      .flatMap((other) => other.tableNumbers),
  );

  const seats = tables
    .filter(({ tableNumber }) => tableNumbers.includes(tableNumber))
    .reduce((sum, { maxPartySize }) => sum + maxPartySize, 0);

  const getOptionHint = (number: number) => {
    if (takenTableNumbers.has(number))
      return tReservations("actions.move.taken");

    const table = tables.find(({ tableNumber }) => tableNumber === number);

    return (
      table &&
      tReservations("partySizeRange", {
        max: table.maxPartySize,
        min: table.minPartySize,
      })
    );
  };

  const onSubmitHandler = async (values: MoveReservationForm) => {
    if (tablesLabel(values.tableNumbers) === tablesLabel(currentTableNumbers)) {
      closeDialog();

      return;
    }

    try {
      setDialog({ confirmLoading: true });

      await fetcher(`${getReservationsUrl(organizationSlug)}/${id}/tables`, {
        body: JSON.stringify(values satisfies MoveReservationDto),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });

      enqueueSnackbar(
        tReservations("actions.move.success", {
          name: name ?? tReservations("anonymous"),
          tables: tablesLabel(values.tableNumbers),
        }),
        { variant: "success" },
      );

      closeDialog();

      onMoved();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });

      onMoved();
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={MOVE_RESERVATION_FORM_ID} onSubmit={onSubmit}>
      <DialogContentText>
        {tReservations(
          status === "seated"
            ? "actions.move.hint.seated"
            : "actions.move.hint.booked",
        )}
      </DialogContentText>
      <TableNumbersField
        error={errors.tableNumbers?.message}
        getOptionDisabled={(number) => takenTableNumbers.has(number)}
        getOptionHint={getOptionHint}
        onChange={(value) =>
          setValue(
            "tableNumbers",
            value.toSorted((a, b) => a - b),
            { shouldValidate: isSubmitted },
          )
        }
        options={tables.map(({ tableNumber }) => tableNumber)}
        value={tableNumbers}
      />
      {seats > 0 && seats < partySize && (
        <Alert severity="warning">
          {tReservations("actions.move.tooSmall", { count: partySize, seats })}
        </Alert>
      )}
    </FormBox>
  );
};

export default MoveReservationDialog;
