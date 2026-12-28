"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useRef } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import useSWRMutation from "swr/mutation";

import BatchSkippedList from "../../../../BatchSkippedList";
import { type DraftForm, useDraftFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useMonthFormat } from "@/hooks/useMonthFormat";

import { zodResolver } from "@hookform/resolvers/zod";

import { Add, DeleteOutlined } from "@mui/icons-material";
import {
  Button,
  FormControl,
  type FormControlProps,
  FormLabel,
  IconButton,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceBatchResult,
  AttendanceEmployeeSummary,
  PayrollEarningInput,
  PayrollEarningType,
  PayrollStatement,
  PayrollStatementPage,
} from "@/types/attendance";

import {
  fromCents,
  getMonthlyStatementsQuery,
  payrollPath,
  toCents,
} from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const StyledFormControl = styled(FormControl)<FormControlProps>(
  ({ theme }) => ({
    gap: theme.spacing(2),
  }),
);

const EarningRowStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(1),
}));

const StyledButton = styled(Button)({
  alignSelf: "flex-start",
});

interface DraftDialogProps {
  currency: string;
  earnings?: PayrollEarningInput[];
  earningTypes: PayrollEarningType[];
  employeeId?: string;
  employees: Pick<AttendanceEmployeeSummary, "email" | "id" | "name">[];
  month: string;
  mutate: () => void;
  organizationSlug: string;
  reason?: string;
}

const toEarningFields = (earnings: PayrollEarningInput[]) =>
  earnings.map(({ amountCents, earningTypeId }) => ({
    amount: fromCents(amountCents),
    earningTypeId,
  }));

const DraftDialog = ({
  currency,
  earnings: initialEarnings = [],
  earningTypes,
  employeeId: initialEmployeeId = "",
  employees,
  month: initialMonth,
  mutate,
  organizationSlug,
  reason: initialReason = "",
}: DraftDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const monthFormat = useMonthFormat();

  const draftFormSchema = useDraftFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    getValues,
    handleSubmit,
    register,
    setValue,
    trigger,
  } = useForm<DraftForm>({
    defaultValues: {
      earnings: toEarningFields(initialEarnings),
      employeeId: initialEmployeeId,
      month: initialMonth,
      reason: initialReason,
    },
    resolver: zodResolver(draftFormSchema),
  });

  const [earnings, employeeId, month, reason] = useWatch({
    control,
    name: ["earnings", "employeeId", "month", "reason"],
  });

  const { append, fields, remove, replace } = useFieldArray({
    control,
    name: "earnings",
  });

  const {
    isMutating: isLoadingEarnings,
    reset: resetEarnings,
    trigger: triggerEarnings,
  } = useSWRMutation(
    payrollPath(organizationSlug, "org", "earnings"),
    (url: string, { arg }: { arg: { employeeId: string; month: string } }) =>
      fetcher<PayrollEarningInput[]>(`${url}?${new URLSearchParams(arg)}`),
  );

  const { trigger: triggerStatements } = useSWRMutation(
    payrollPath(organizationSlug, "org", "statements"),
    (url: string, { arg }: { arg: { email: string; month: string } }) =>
      fetcher<PayrollStatementPage>(
        `${url}?${getMonthlyStatementsQuery(arg.email, arg.month)}`,
      ),
  );

  const loadingEarnings = useRef<Promise<void>>(Promise.resolve());
  const loadingReason = useRef<Promise<void>>(Promise.resolve());
  const loadedReason = useRef(initialReason);

  const loadReason = (employeeId: string, month: string) => {
    if (loadedReason.current) setValue("reason", "");
    loadedReason.current = "";

    const email = employees.find(({ id }) => id === employeeId)?.email;
    if (!email || !month) {
      loadingReason.current = Promise.resolve();

      return;
    }

    loadingReason.current = triggerStatements({ email, month }).then(
      ({ data }) => {
        if (
          getValues("employeeId") !== employeeId ||
          getValues("month") !== month ||
          getValues("reason")
        )
          return;

        loadedReason.current =
          data.find((statement) => statement.employeeId === employeeId)
            ?.reason ?? "";
        setValue("reason", loadedReason.current);
      },
    );
    loadingReason.current.catch(() => {});
  };

  const loadEarnings = (employeeId: string, month: string) => {
    replace([]);

    if (!earningTypes.length || !employeeId || !month) {
      resetEarnings();
      loadingEarnings.current = Promise.resolve();

      return;
    }

    const loading = triggerEarnings({ employeeId, month }).then((entered) => {
      if (loadingEarnings.current !== loading) return;

      replace(toEarningFields(entered));
    });
    loadingEarnings.current = loading;
    // 只為了不讓 rejection 變成 unhandled；失敗仍留在 ref，送出時 await 會拋出
    loadingEarnings.current.catch(() => {});
  };

  const onSubmitHandler = async (parsed: DraftForm) => {
    try {
      setDialog({ confirmLoading: true });

      // 送出前等既有加給與說明載完，否則草稿會少掉已登錄的項目、清掉原本的說明
      await Promise.all([loadingEarnings.current, loadingReason.current]);

      if (!(await trigger("earnings"))) {
        setDialog({ confirmLoading: false });

        return;
      }

      const values = {
        ...parsed,
        earnings: getValues("earnings"),
        reason: getValues("reason"),
      };

      if (!values.employeeId) {
        const { skipped, succeeded } = await fetcher<AttendanceBatchResult>(
          payrollPath(organizationSlug, "org", "statements/batch"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              month: values.month,
              reason: values.reason,
            }),
          },
        );

        if (succeeded.length)
          enqueueSnackbar(
            tAttendance("payroll.draftedAll", {
              count: succeeded.length,
              month: dayjs(values.month).format(monthFormat),
            }),
            { variant: "success" },
          );

        mutate();

        if (skipped.length)
          setDialog({
            confirmLoading: false,
            content: (
              <BatchSkippedList
                labels={Object.fromEntries(
                  employees.map(({ id, name }) => [id, name]),
                )}
                skipped={skipped}
              />
            ),
            formId: undefined,
            showConfirm: false,
            title: tAttendance("batch.skipped", { count: skipped.length }),
          });
        else closeDialog();

        return;
      }

      const statement = await fetcher<PayrollStatement>(
        payrollPath(organizationSlug, "org", "statements"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...values,
            earnings: values.earnings.map(({ amount, earningTypeId }) => ({
              amountCents: toCents(amount),
              earningTypeId,
            })),
            idempotencyKey: crypto.randomUUID(),
          }),
        },
      );

      enqueueSnackbar(
        tAttendance("payroll.drafted", {
          month: dayjs(statement.month).format(monthFormat),
          name: statement.employeeName,
        }),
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
    <FormBox id="payroll-draft-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.employeeId}
        fullWidth
        helperText={errors.employeeId?.message}
        label={tAttendance("employee")}
        onChange={(event) => {
          setValue("employeeId", event.target.value, {
            shouldValidate: isSubmitted,
          });

          loadEarnings(event.target.value, month);
          loadReason(event.target.value, month);
        }}
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: { displayEmpty: true },
        }}
        value={employeeId}
      >
        <MenuItem value="">{tAttendance("allEmployees")}</MenuItem>
        {employees.map(({ email, id, name }) => (
          <MenuItem key={id} value={id}>
            <ListItemText
              primary={name}
              secondary={email}
              slotProps={{ secondary: { variant: "caption" } }}
            />
          </MenuItem>
        ))}
      </TextField>
      <DatePicker
        format={monthFormat}
        label={tAttendance("month")}
        onChange={(value) => {
          const nextMonth = value?.isValid() ? value.format("YYYY-MM") : "";

          setValue("month", nextMonth, { shouldValidate: isSubmitted });

          loadEarnings(employeeId, nextMonth);
          loadReason(employeeId, nextMonth);
        }}
        slotProps={{
          textField: {
            error: !!errors.month,
            fullWidth: true,
            helperText: errors.month?.message,
            required: true,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={month ? dayjs.tz(`${month}-01`, STORE_TIMEZONE) : null}
        views={["year", "month"]}
      />
      <TextField
        error={!!errors.reason}
        fullWidth
        helperText={errors.reason?.message}
        label={tAttendance("payroll.draftReason")}
        minRows={3}
        multiline
        value={reason}
        {...register("reason")}
      />
      {earningTypes.length > 0 && !!employeeId && (
        <StyledFormControl component="fieldset" variant="standard">
          <FormLabel component="legend">
            {tAttendance("earnings.label")}
          </FormLabel>
          {fields.map(({ id }, index) => (
            <EarningRowStack direction="row" key={id}>
              <TextField
                error={!!errors.earnings?.[index]?.earningTypeId}
                fullWidth
                helperText={errors.earnings?.[index]?.earningTypeId?.message}
                label={tAttendance("earningTypes.item")}
                onChange={(event) =>
                  setValue(
                    `earnings.${index}.earningTypeId`,
                    event.target.value,
                    { shouldValidate: isSubmitted },
                  )
                }
                required
                select
                value={earnings?.[index]?.earningTypeId ?? ""}
              >
                {earningTypes.map(({ category, id: typeId, name }) => (
                  <MenuItem key={typeId} value={typeId}>
                    {tAttendance("earningCategory.typeOption", {
                      category: tAttendance(
                        `earningCategory.options.${category}`,
                      ),
                      name,
                    })}
                  </MenuItem>
                ))}
              </TextField>
              <NumberSpinner
                error={!!errors.earnings?.[index]?.amount}
                fullWidth
                helperText={errors.earnings?.[index]?.amount?.message}
                label={tAttendance("amount", { currency })}
                min={0}
                onValueChange={(value) =>
                  setValue(`earnings.${index}.amount`, value ?? 0, {
                    shouldValidate: isSubmitted,
                  })
                }
                required
                step={0.01}
                value={earnings?.[index]?.amount ?? 0}
              />
              <IconButton
                color="error"
                onClick={() => remove(index)}
                size="small"
              >
                <DeleteOutlined fontSize="small" />
              </IconButton>
            </EarningRowStack>
          ))}
          <StyledButton
            disabled={isLoadingEarnings}
            onClick={() => append({ amount: 0, earningTypeId: "" })}
            startIcon={<Add />}
            variant="outlined"
          >
            {tAttendance("add")}
          </StyledButton>
        </StyledFormControl>
      )}
    </FormBox>
  );
};

export default DraftDialog;
