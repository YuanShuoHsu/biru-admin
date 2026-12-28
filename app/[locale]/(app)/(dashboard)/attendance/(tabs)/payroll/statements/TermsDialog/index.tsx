"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";

import MoreFields from "../../../../MoreFields";
import {
  AMOUNT_FIELDS,
  COMMON_AMOUNT_FIELDS,
  DECLARED_INSURANCE_FIELDS,
  EMPLOYER_PERCENT_FIELD,
  type TermsForm,
  UNCOMMON_FIELDS,
  useTermsFormSchema,
  VOLUNTARY_PERCENT_FIELD,
} from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useMonthFormat } from "@/hooks/useMonthFormat";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Checkbox,
  FormControl,
  FormControlLabel,
  type FormControlProps,
  FormLabel,
  ListItemText,
  MenuItem,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import {
  payrollEmploymentInsuranceExemptionValues,
  payrollHealthInsuranceExemptionValues,
  payrollHealthSupplementExemptionValues,
  payrollLaborInsuranceExemptionValues,
  payrollMonthlyProrationValues,
  payrollSalaryTypeValues,
  payrollTaxMethodValues,
} from "@/types/api";
import type {
  AttendanceEmployeeSummary,
  PayrollTerms,
} from "@/types/attendance";

import {
  fromCents,
  payrollPath,
  toCents,
  toStoreDate,
} from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const StyledFormControlLabel = styled(FormControlLabel)({
  alignSelf: "flex-start",
});

const StyledFormControl = styled(FormControl)<FormControlProps>(
  ({ theme }) => ({
    gap: theme.spacing(2),

    "& > legend": {
      marginBottom: theme.spacing(2),
    },
  }),
);

interface ExemptionSelectProps {
  label: string;
  none: string;
  onChange: (value: string) => void;
  options: { label: string; value: string }[];
  value?: string | null;
}

const ExemptionSelect = ({
  label,
  none,
  onChange,
  options,
  value,
}: ExemptionSelectProps) => (
  <TextField
    fullWidth
    label={label}
    onChange={(event) => onChange(event.target.value)}
    select
    value={value ?? ""}
  >
    <MenuItem value="">{none}</MenuItem>
    {options.map((option) => (
      <MenuItem key={option.value} value={option.value}>
        {option.label}
      </MenuItem>
    ))}
  </TextField>
);

type EmployeeValues = Omit<TermsForm, "effectiveFrom" | "employeeId">;

interface TermsDialogProps {
  currency: string;
  effectiveMonth?: string;
  employeeId?: string;
  employees: Pick<
    AttendanceEmployeeSummary,
    | "email"
    | "employmentInsuranceEligible"
    | "id"
    | "name"
    | "pensionApplicable"
  >[];
  mutate: () => void;
  organizationSlug: string;
  terms: PayrollTerms[];
}

const TermsDialog = ({
  currency,
  effectiveMonth,
  employeeId = "",
  employees,
  mutate,
  organizationSlug,
  terms,
}: TermsDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const monthFormat = useMonthFormat();

  const termsFormSchema = useTermsFormSchema();

  const findTerms = (employeeId?: string, effectiveFrom?: string) => {
    const employeeTerms = terms.filter(
      (item) => item.employeeId === employeeId,
    );

    const inEffect =
      effectiveFrom &&
      employeeTerms.find(
        (item) => !dayjs(item.effectiveFrom).isAfter(effectiveFrom),
      );
    const earliest = employeeTerms.find(
      (item) => item.effectiveFrom === employeeTerms.at(-1)?.effectiveFrom,
    );

    return (inEffect || earliest)?.terms;
  };

  const employeeValues = (
    employeeId?: string,
    effectiveFrom?: string,
  ): EmployeeValues => {
    const current = findTerms(employeeId, effectiveFrom);

    return {
      employerPercent: current?.insurance?.employerPercent || 6,
      healthDependents: current?.insurance?.healthDependents ?? 0,
      healthInsuranceExemption:
        current?.insurance?.healthInsuranceExemption ?? null,
      healthSupplementExemption:
        current?.insurance?.healthSupplementExemption ?? null,
      employmentInsuranceExemption:
        current?.insurance?.employmentInsuranceExemption ?? null,
      laborInsuranceExemption:
        current?.insurance?.laborInsuranceExemption ?? null,
      monthlyProration: current?.monthlyProration ?? "thirtyDays",
      salaryType: current?.salaryType ?? "monthly",
      sourceNote:
        terms.find(
          (item) =>
            item.employeeId === employeeId &&
            dayjs(item.effectiveFrom).isSame(effectiveFrom),
        )?.terms.sourceNote ?? "",
      taxMethod: current?.insurance?.taxMethod ?? "resident5",
      voluntaryHealthInsurance:
        current?.insurance?.voluntaryHealthInsurance ?? false,
      voluntaryPercent: current?.insurance?.voluntaryPercent ?? 0,
      withholdingDependents: current?.insurance?.withholdingDependents ?? 0,
      ...(Object.fromEntries(
        AMOUNT_FIELDS.map((name) => [
          name,
          current ? fromCents(current[`${name}Cents`] ?? "0") : 0,
        ]),
      ) as Record<(typeof AMOUNT_FIELDS)[number], number>),
    };
  };

  const defaultEffectiveFrom = (
    effectiveMonth
      ? dayjs.tz(`${effectiveMonth}-01`, STORE_TIMEZONE)
      : dayjs().tz(STORE_TIMEZONE).startOf("month")
  ).toISOString();

  const {
    control,
    formState: { defaultValues, errors, isSubmitted },
    getValues,
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<TermsForm>({
    defaultValues: {
      effectiveFrom: defaultEffectiveFrom,
      employeeId,
      ...employeeValues(employeeId, defaultEffectiveFrom),
    },
    resolver: zodResolver(termsFormSchema),
  });

  const values = useWatch({ control });

  const employee = employees.find(({ id }) => id === values.employeeId);
  const employmentInsuranceEligible =
    employee?.employmentInsuranceEligible ?? true;
  const pensionApplicable = employee?.pensionApplicable ?? true;
  const employmentExemptionSelectable =
    employmentInsuranceEligible &&
    values.laborInsuranceExemption !== "oldAgeBenefit";
  const declared = findTerms(
    values.employeeId,
    values.effectiveFrom,
  )?.insurance;

  const editedNamesRef = useRef(new Set<keyof EmployeeValues>());

  const handleEffectiveFromChange = (effectiveFrom: string) => {
    if (!effectiveFrom)
      return setValue("effectiveFrom", "", { shouldValidate: isSubmitted });

    const current = getValues();
    const loaded = employeeValues(current.employeeId, effectiveFrom);

    // 換月後預設值可能剛好等於輸入值，所以改過的欄位要一直記著，否則再換月會被清掉
    (Object.keys(loaded) as (keyof EmployeeValues)[])
      .filter((name) => current[name] !== defaultValues?.[name])
      .forEach((name) => editedNamesRef.current.add(name));

    reset({ ...current, ...loaded, effectiveFrom });
    editedNamesRef.current.forEach((name) => setValue(name, current[name]));
  };

  const onSubmitHandler = async (form: TermsForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(payrollPath(organizationSlug, "org", "terms"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          effectiveFrom: dayjs(form.effectiveFrom)
            .tz(STORE_TIMEZONE)
            .format("YYYY-MM-DD"),
          employeeId: form.employeeId,
          monthlyProration: form.monthlyProration,
          salaryType: form.salaryType,
          ...(form.sourceNote && { sourceNote: form.sourceNote }),
          ...Object.fromEntries(
            AMOUNT_FIELDS.map((name) => [`${name}Cents`, toCents(form[name])]),
          ),
          insurance: {
            employerPercent: form.employerPercent,
            ...(employmentExemptionSelectable &&
              form.employmentInsuranceExemption && {
                employmentInsuranceExemption: form.employmentInsuranceExemption,
              }),
            healthDependents: form.healthDependents,
            ...(form.healthInsuranceExemption && {
              healthInsuranceExemption: form.healthInsuranceExemption,
            }),
            ...(form.healthSupplementExemption && {
              healthSupplementExemption: form.healthSupplementExemption,
            }),
            ...(form.laborInsuranceExemption && {
              laborInsuranceExemption: form.laborInsuranceExemption,
            }),
            taxMethod: form.taxMethod,
            voluntaryHealthInsurance:
              !form.healthInsuranceExemption && form.voluntaryHealthInsurance,
            voluntaryPercent: form.voluntaryPercent,
            withholdingDependents:
              form.taxMethod === "table" ? form.withholdingDependents : 0,
          },
        }),
      });

      enqueueSnackbar(
        tAttendance("payroll.termsUpdated", { name: employee?.name ?? "" }),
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

  const amountField = (name: (typeof AMOUNT_FIELDS)[number]) => (
    <NumberSpinner
      error={!!errors[name]}
      fullWidth
      helperText={errors[name]?.message}
      key={name}
      label={tAttendance(name, {
        currency,
        salaryType: values.salaryType ?? "monthly",
      })}
      min={0}
      onValueChange={(value) =>
        setValue(name, value ?? 0, { shouldValidate: isSubmitted })
      }
      step={0.01}
      value={values[name] ?? 0}
    />
  );

  const percentField = ({
    max,
    min,
    name,
  }: typeof EMPLOYER_PERCENT_FIELD | typeof VOLUNTARY_PERCENT_FIELD) => (
    <NumberSpinner
      error={!!errors[name]}
      fullWidth
      helperText={errors[name]?.message}
      key={name}
      label={tAttendance(name)}
      max={max}
      min={min}
      onValueChange={(value) =>
        setValue(name, value ?? min, { shouldValidate: isSubmitted })
      }
      value={values[name] ?? min}
    />
  );

  // 不是預設值才算填過
  const isFilled =
    values.monthlyProration !== "thirtyDays" ||
    values.employerPercent !== EMPLOYER_PERCENT_FIELD.min ||
    !!(
      values.otherDeduction ||
      values.laborInsuranceExemption ||
      values.employmentInsuranceExemption ||
      values.healthInsuranceExemption ||
      values.healthSupplementExemption ||
      values.voluntaryHealthInsurance ||
      values.sourceNote
    );

  return (
    <FormBox id="payroll-terms-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.employeeId}
        fullWidth
        helperText={errors.employeeId?.message}
        label={tAttendance("employee")}
        onChange={(event) => {
          editedNamesRef.current.clear();

          reset({
            effectiveFrom: values.effectiveFrom,
            employeeId: event.target.value,
            ...employeeValues(event.target.value, values.effectiveFrom),
          });
        }}
        required
        select
        value={values.employeeId ?? ""}
      >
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
        label={tAttendance("effectiveFrom")}
        onChange={(value) =>
          handleEffectiveFromChange(toStoreDate(value, "YYYY-MM-01"))
        }
        slotProps={{
          textField: {
            error: !!errors.effectiveFrom,
            fullWidth: true,
            helperText: errors.effectiveFrom?.message,
            required: true,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={values.effectiveFrom ? dayjs(values.effectiveFrom) : null}
        views={["year", "month"]}
      />
      <TextField
        error={!!errors.salaryType}
        fullWidth
        helperText={errors.salaryType?.message}
        label={tAttendance("salaryType.label")}
        required
        select
        value={values.salaryType ?? ""}
        {...register("salaryType")}
      >
        {payrollSalaryTypeValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tAttendance(`salaryType.options.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      {COMMON_AMOUNT_FIELDS.map(amountField)}
      {declared && (
        <StyledFormControl component="fieldset" variant="standard">
          <FormLabel component="legend">
            {tAttendance("declaredInsurance")}
          </FormLabel>
          {DECLARED_INSURANCE_FIELDS.map((name) => (
            <TextField
              fullWidth
              key={name}
              label={tAttendance(name, { currency })}
              slotProps={{ input: { readOnly: true } }}
              value={format.number(declared[name])}
            />
          ))}
        </StyledFormControl>
      )}
      {!values.healthInsuranceExemption && (
        <NumberSpinner
          error={!!errors.healthDependents}
          fullWidth
          helperText={errors.healthDependents?.message}
          label={tAttendance("healthDependents")}
          max={20}
          min={0}
          onValueChange={(value) =>
            setValue("healthDependents", value ?? 0, {
              shouldValidate: isSubmitted,
            })
          }
          value={values.healthDependents ?? 0}
        />
      )}
      {pensionApplicable && percentField(VOLUNTARY_PERCENT_FIELD)}
      <TextField
        error={!!errors.taxMethod}
        fullWidth
        helperText={errors.taxMethod?.message}
        label={tAttendance("taxMethod.label")}
        required
        select
        value={values.taxMethod ?? ""}
        {...register("taxMethod")}
      >
        {payrollTaxMethodValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tAttendance(`taxMethod.options.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      {values.taxMethod === "table" && (
        <NumberSpinner
          error={!!errors.withholdingDependents}
          fullWidth
          helperText={errors.withholdingDependents?.message}
          label={tAttendance("withholdingDependents")}
          max={99}
          min={0}
          onValueChange={(value) =>
            setValue("withholdingDependents", value ?? 0, {
              shouldValidate: isSubmitted,
            })
          }
          value={values.withholdingDependents ?? 0}
        />
      )}
      <MoreFields
        description={tAttendance("payroll.moreTerms.description")}
        filled={isFilled}
        invalid={UNCOMMON_FIELDS.some((name) => errors[name])}
        title={tAttendance("payroll.moreTerms.label")}
      >
        <TextField
          error={!!errors.monthlyProration}
          fullWidth
          helperText={errors.monthlyProration?.message}
          label={tAttendance("monthlyProration.label")}
          required
          select
          value={values.monthlyProration ?? ""}
          {...register("monthlyProration")}
        >
          {payrollMonthlyProrationValues.map((value) => (
            <MenuItem key={value} value={value}>
              {tAttendance(`monthlyProration.options.${value}`)}
            </MenuItem>
          ))}
        </TextField>
        {amountField("otherDeduction")}
        <ExemptionSelect
          label={tAttendance("laborInsuranceExemption.label")}
          none={tAttendance("laborInsuranceExemption.none")}
          onChange={(value) =>
            setValue(
              "laborInsuranceExemption",
              payrollLaborInsuranceExemptionValues.find(
                (option) => option === value,
              ) ?? null,
            )
          }
          options={payrollLaborInsuranceExemptionValues.map((option) => ({
            label: tAttendance(`laborInsuranceExemption.options.${option}`),
            value: option,
          }))}
          value={values.laborInsuranceExemption}
        />
        {employmentExemptionSelectable && (
          <ExemptionSelect
            label={tAttendance("employmentInsuranceExemption.label")}
            none={tAttendance("employmentInsuranceExemption.none")}
            onChange={(value) =>
              setValue(
                "employmentInsuranceExemption",
                payrollEmploymentInsuranceExemptionValues.find(
                  (option) => option === value,
                ) ?? null,
              )
            }
            options={payrollEmploymentInsuranceExemptionValues.map(
              (option) => ({
                label: tAttendance(
                  `employmentInsuranceExemption.options.${option}`,
                ),
                value: option,
              }),
            )}
            value={values.employmentInsuranceExemption}
          />
        )}
        <ExemptionSelect
          label={tAttendance("healthInsuranceExemption.label")}
          none={tAttendance("healthInsuranceExemption.none")}
          onChange={(value) =>
            setValue(
              "healthInsuranceExemption",
              payrollHealthInsuranceExemptionValues.find(
                (option) => option === value,
              ) ?? null,
            )
          }
          options={payrollHealthInsuranceExemptionValues.map((option) => ({
            label: tAttendance(`healthInsuranceExemption.options.${option}`),
            value: option,
          }))}
          value={values.healthInsuranceExemption}
        />
        {!values.healthInsuranceExemption && (
          <StyledFormControlLabel
            control={
              <Checkbox
                checked={!!values.voluntaryHealthInsurance}
                onChange={(_, checked) =>
                  setValue("voluntaryHealthInsurance", checked)
                }
              />
            }
            label={tAttendance("voluntaryHealthInsurance")}
          />
        )}
        {(!!values.healthInsuranceExemption ||
          !values.voluntaryHealthInsurance) && (
          <ExemptionSelect
            label={tAttendance("healthSupplementExemption.label")}
            none={tAttendance("healthSupplementExemption.none")}
            onChange={(value) =>
              setValue(
                "healthSupplementExemption",
                payrollHealthSupplementExemptionValues.find(
                  (option) => option === value,
                ) ?? null,
              )
            }
            options={payrollHealthSupplementExemptionValues.map((option) => ({
              label: tAttendance(`healthSupplementExemption.options.${option}`),
              value: option,
            }))}
            value={values.healthSupplementExemption}
          />
        )}
        {pensionApplicable && percentField(EMPLOYER_PERCENT_FIELD)}
        <TextField
          error={!!errors.sourceNote}
          fullWidth
          helperText={errors.sourceNote?.message}
          label={tAttendance("sourceNote")}
          minRows={3}
          multiline
          {...register("sourceNote")}
        />
      </MoreFields>
    </FormBox>
  );
};

export default TermsDialog;
