"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { type Messages, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type LeaveCaseForm, useLeaveCaseFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Alert,
  Checkbox,
  Divider,
  FormControlLabel,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceEmployeeSummary,
  AttendanceLeaveCase,
  AttendanceLeaveType,
  AttendanceParentalChild,
  AttendanceRequest,
} from "@/types/attendance";

import {
  attendancePath,
  getStatutoryLeaveName,
  isChildLeave,
  toStoreDate,
} from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const LEAVE_CASE_HINTS = {
  childcare: ["childcareLimit", "childcarePay", "parentalTenure"],
  maternity: [
    "calendarEnd",
    "calendarPay",
    "maternitySubsidy",
    "maternityReturn",
    "maternityPrenatal",
  ],
  miscarriage28: ["calendarEnd", "calendarPay"],
  miscarriage5: ["calendarEnd", "calendarPay", "miscarriageSubsidy"],
  miscarriage7: ["calendarEnd", "calendarPay", "miscarriageSubsidy"],
  parental: ["parentalLimit", "parentalPeriod", "parentalTenure"],
  paternity: ["paternityLimit", "prenatalSubsidy", "paternityTransition"],
  prenatal: ["prenatalSubsidy"],
} satisfies Partial<
  Record<
    AttendanceLeaveType["statutoryKind"],
    (keyof Messages["attendance"]["leaveCaseHint"])[]
  >
>;

const hasLeaveCaseHints = (
  kind: AttendanceLeaveType["statutoryKind"],
): kind is keyof typeof LEAVE_CASE_HINTS => kind in LEAVE_CASE_HINTS;

// 育兒假可以請到子女滿 9 歲，結束日由後端依出生日推得
const CHILDCARE_MAX_AGE = 9;

const HintStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const StyledFormControlLabel = styled(FormControlLabel)({
  alignSelf: "flex-start",
});

interface LeaveCaseDialogProps {
  employeeId?: string;
  employees: AttendanceEmployeeSummary[];
  leaveCase?: AttendanceLeaveCase;
  leaveTypes: AttendanceLeaveType[];
  mutate: () => void;
  organizationSlug: string;
  parentalChildren: AttendanceParentalChild[];
  request?: AttendanceRequest;
}

const LeaveCaseDialog = ({
  employeeId: selfEmployeeId,
  employees,
  leaveCase,
  leaveTypes,
  mutate,
  organizationSlug,
  parentalChildren,
  request,
}: LeaveCaseDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const leaveCaseFormSchema = useLeaveCaseFormSchema(leaveTypes);

  const requestDay = dayjs(request?.startsAt)
    .tz(STORE_TIMEZONE)
    .startOf("day")
    .toISOString();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<LeaveCaseForm>({
    defaultValues: {
      childId: leaveCase?.childId ?? "",
      earlyParentalAgreed: false,
      employeeId: leaveCase?.employeeId ?? request?.employeeId ?? "",
      endsAt:
        leaveCase?.endsAt ??
        (request
          ? dayjs(request.endsAt).subtract(1, "millisecond").add(1, "day")
          : dayjs().add(1, "month")
        )
          .tz(STORE_TIMEZONE)
          .startOf("day")
          .toISOString(),
      eventDate: leaveCase?.eventDate ?? requestDay,
      extensionAgreed: false,
      leaveTypeId: leaveCase?.leaveTypeId ?? request?.leaveTypeId ?? "",
      reason: leaveCase?.reason ?? request?.reason ?? "",
      reference: leaveCase?.reference ?? "",
      startsAt: leaveCase?.startsAt ?? requestDay,
    },
    resolver: zodResolver(leaveCaseFormSchema),
  });

  const [
    childId,
    earlyParentalAgreed,
    employeeId,
    endsAt,
    eventDate,
    extensionAgreed,
    leaveTypeId,
    startsAt,
  ] = useWatch({
    control,
    name: [
      "childId",
      "earlyParentalAgreed",
      "employeeId",
      "endsAt",
      "eventDate",
      "extensionAgreed",
      "leaveTypeId",
      "startsAt",
    ],
  });

  const leaveType = leaveTypes.find(({ id }) => id === leaveTypeId);

  const needsChild = isChildLeave(leaveType?.statutoryKind);
  const isChildcareLeave = leaveType?.statutoryKind === "childcare";

  const employeeChildren = parentalChildren.filter(
    (child) => child.employeeId === employeeId,
  );

  const leaveCaseHints =
    leaveType && hasLeaveCaseHints(leaveType.statutoryKind)
      ? LEAVE_CASE_HINTS[leaveType.statutoryKind]
      : [];
  const isMarriageLeave = leaveType?.statutoryKind === "marriage";
  const fixedCalendarDays = leaveType?.fixedCalendarDays ?? null;
  const isEndFixed = !!fixedCalendarDays || isChildcareLeave;
  const childBirthDate = employeeChildren.find(
    ({ id }) => id === childId,
  )?.birthDate;
  const childcareEndsAt = childBirthDate
    ? dayjs(childBirthDate).tz(STORE_TIMEZONE).add(CHILDCARE_MAX_AGE, "year")
    : null;
  const shownEndsAt = isChildcareLeave
    ? childcareEndsAt
    : fixedCalendarDays && startsAt
      ? dayjs(startsAt).tz(STORE_TIMEZONE).add(fixedCalendarDays, "day")
      : endsAt
        ? dayjs(endsAt)
        : null;

  const onSubmitHandler = async (values: LeaveCaseForm) => {
    try {
      setDialog({ confirmLoading: true });

      const leaveCaseValues = {
        ...(!isEndFixed && { endsAt: values.endsAt }),
        startsAt: values.startsAt,
        ...(needsChild
          ? {
              childId: values.childId,
              earlyParentalAgreed: values.earlyParentalAgreed,
            }
          : { eventDate: values.eventDate, reference: values.reference }),
        ...(isMarriageLeave ? { extensionAgreed: values.extensionAgreed } : {}),
      };

      await fetcher(
        attendancePath(
          organizationSlug,
          "org",
          request
            ? `requests/${request.id}/review`
            : leaveCase
              ? `leave-cases/${leaveCase.id}`
              : "leave-cases",
        ),
        {
          method: request || leaveCase ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            request
              ? { leaveCase: leaveCaseValues, status: "approved" }
              : {
                  ...leaveCaseValues,
                  employeeId: values.employeeId,
                  leaveTypeId: values.leaveTypeId,
                  reason: values.reason,
                },
          ),
        },
      );

      const leaveTypeName = leaveType
        ? getStatutoryLeaveName(tAttendance, leaveType)
        : "";

      enqueueSnackbar(
        request
          ? tAttendance("reviews.approved", {
              employee: request.employeeName,
              name: leaveTypeName,
            })
          : tAttendance(
              leaveCase ? "leaveCases.updated" : "leaveCases.created",
              {
                leaveType: leaveTypeName,
                name:
                  employees.find(({ id }) => id === values.employeeId)?.name ??
                  "",
              },
            ),
        { variant: "success" },
      );

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), {
        variant: "error",
      });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="attendance-leave-case-form" onSubmit={onSubmit}>
      <TextField
        disabled={!!leaveCase || !!request}
        error={!!errors.employeeId}
        fullWidth
        helperText={errors.employeeId?.message}
        label={tAttendance("employee")}
        onChange={(event) => {
          setValue("employeeId", event.target.value, {
            shouldValidate: isSubmitted,
          });

          setValue("childId", "");
        }}
        required
        select
        value={employeeId}
      >
        {employees
          .filter(({ id }) => id !== selfEmployeeId)
          .map(({ email, id, name }) => (
            <MenuItem key={id} value={id}>
              <ListItemText
                primary={name}
                secondary={email}
                slotProps={{ secondary: { variant: "caption" } }}
              />
            </MenuItem>
          ))}
      </TextField>
      <TextField
        disabled={!!leaveCase || !!request}
        error={!!errors.leaveTypeId}
        fullWidth
        helperText={errors.leaveTypeId?.message}
        label={tAttendance("leaveType.label")}
        onChange={(event) => {
          setValue("leaveTypeId", event.target.value, {
            shouldValidate: isSubmitted,
          });

          setValue("childId", "");
          setValue("earlyParentalAgreed", false);
          setValue("extensionAgreed", false);
        }}
        required
        select
        value={leaveTypeId}
      >
        {leaveTypes
          .filter(({ enabled, eventLeave }) => enabled && eventLeave)
          .map((leaveType) => (
            <MenuItem key={leaveType.id} value={leaveType.id}>
              {getStatutoryLeaveName(tAttendance, leaveType)}
            </MenuItem>
          ))}
      </TextField>
      {leaveCaseHints.length > 0 && (
        <Alert severity="info">
          <HintStack divider={<Divider />}>
            {leaveCaseHints.map((hint) => (
              <Typography key={hint} variant="body2">
                {tAttendance(`leaveCaseHint.${hint}`)}
              </Typography>
            ))}
          </HintStack>
        </Alert>
      )}
      {!needsChild && (
        <TextField
          error={!!errors.reference}
          fullWidth
          helperText={
            errors.reference?.message ?? tAttendance("caseReference.helper")
          }
          label={tAttendance("caseReference.label")}
          required
          {...register("reference")}
        />
      )}
      {needsChild && (
        <TextField
          error={!!errors.childId}
          fullWidth
          helperText={
            errors.childId?.message ??
            (employeeId &&
              !employeeChildren.length &&
              tAttendance("parentalChildMissing"))
          }
          label={tAttendance("parentalChild")}
          onChange={(event) =>
            setValue("childId", event.target.value, {
              shouldValidate: isSubmitted,
            })
          }
          required
          select
          value={childId}
        >
          {employeeChildren.map(({ id, label, reference }) => (
            <MenuItem key={id} value={id}>
              {label}
              {tCommon("middleDot")}
              {reference}
            </MenuItem>
          ))}
        </TextField>
      )}
      {!needsChild && (
        <DatePicker
          label={tAttendance("eventDate")}
          onChange={(value) =>
            setValue("eventDate", toStoreDate(value), {
              shouldValidate: isSubmitted,
            })
          }
          slotProps={{
            textField: {
              error: !!errors.eventDate,
              fullWidth: true,
              helperText: errors.eventDate?.message,
              required: true,
            },
          }}
          timezone={STORE_TIMEZONE}
          value={eventDate ? dayjs(eventDate) : null}
        />
      )}
      <DatePicker
        label={tAttendance("startsAt")}
        maxDate={isEndFixed || !endsAt ? undefined : dayjs(endsAt)}
        onChange={(value) =>
          setValue("startsAt", toStoreDate(value), {
            shouldValidate: isSubmitted,
          })
        }
        slotProps={{
          textField: {
            error: !!errors.startsAt,
            fullWidth: true,
            helperText: errors.startsAt?.message,
            required: true,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={startsAt ? dayjs(startsAt) : null}
      />
      <DatePicker
        disabled={isEndFixed}
        label={tAttendance("endsAt")}
        minDate={startsAt ? dayjs(startsAt) : undefined}
        onChange={(value) =>
          setValue("endsAt", toStoreDate(value), {
            shouldValidate: isSubmitted,
          })
        }
        slotProps={{
          textField: {
            error: !!errors.endsAt,
            fullWidth: true,
            helperText: errors.endsAt?.message,
            required: !isEndFixed,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={shownEndsAt}
      />
      {isMarriageLeave && (
        <StyledFormControlLabel
          control={
            <Checkbox
              checked={extensionAgreed}
              onChange={(_, checked) => setValue("extensionAgreed", checked)}
            />
          }
          label={tAttendance("extensionAgreed")}
        />
      )}
      {needsChild && (
        <StyledFormControlLabel
          control={
            <Checkbox
              checked={earlyParentalAgreed}
              onChange={(_, checked) =>
                setValue("earlyParentalAgreed", checked)
              }
            />
          }
          label={tAttendance("earlyParentalAgreed")}
        />
      )}
      {!request && (
        <TextField
          error={!!errors.reason}
          fullWidth
          helperText={errors.reason?.message}
          label={tAttendance("reason.label")}
          minRows={3}
          multiline
          required
          {...register("reason")}
        />
      )}
    </FormBox>
  );
};

export default LeaveCaseDialog;
