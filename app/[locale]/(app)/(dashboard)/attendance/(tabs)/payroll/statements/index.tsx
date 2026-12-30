"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import useSWR from "swr";

import ActionListCard, { type ActionListItem } from "../../../ActionListCard";
import { getMonthlyPayroll, type MonthlyPayroll } from "./definitions";
import EmployerSupplementDialog from "./EmployerSupplementDialog";
import MissingPayrollSettings from "../../../MissingPayrollSettings";

import ReportMonthToolbar, {
  useReportMonth,
} from "@/components/ReportMonthToolbar";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { usePayslipDialog } from "@/hooks/usePayslipDialog";
import { usePayrollDialogs } from "@/hooks/usePayrollDialogs";
import { useEmployeeLabels } from "@/hooks/useEmployeeLabels";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useRoutes } from "@/hooks/useRoutes";

import {
  Button,
  Card,
  CardContent,
  LinearProgress,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceEmployeeSummary,
  PayrollEarningType,
  PayrollStatementListItem,
  PayrollTerms,
} from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import { fromCents, type PayrollSetting } from "@/utils/attendance";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const PAYROLL_STEPS = ["draft", "review", "publish"] as const;

const RECORDS_PATH = "/attendance/payroll/statements/records";
const SETTINGS_PATH = "/attendance/settings/general";

const StepsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const ButtonsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface PayrollProps {
  canCreate?: boolean;
  canManage?: boolean;
  canManageTerms?: boolean;
  earningTypes?: PayrollEarningType[];
  employees?: AttendanceEmployeeSummary[];
  loading?: boolean;
  missingSettings?: PayrollSetting[];
  month?: string;
  organization?: Organization;
  payroll?: MonthlyPayroll;
  terms?: PayrollTerms[];
}

const Payroll = ({
  canCreate = false,
  canManage = false,
  canManageTerms = false,
  earningTypes = [],
  employees = [],
  loading = false,
  missingSettings = [],
  month: initialMonth = "",
  organization,
  payroll: initialPayroll,
  terms = [],
}: PayrollProps) => {
  const currency = organization?.currency ?? "";
  const organizationSlug = organization?.slug ?? "";

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const tAttendance = useTranslations("attendance");

  const employeeLabels = useEmployeeLabels(employees);
  const navItem = useRoutes();
  const showPayslip = usePayslipDialog(currency);

  const { changeMonth, isPending, month } = useReportMonth(initialMonth);

  const { data: payroll = initialPayroll, mutate } = useSWR(
    !loading && ["monthly-payroll", organizationSlug, initialMonth],
    ([, slug, month]: [string, string, string]) =>
      getMonthlyPayroll(slug, month),
    { fallbackData: initialPayroll },
  );

  const {
    handleBlockersDialog,
    handleDraftDialog,
    handleTermsDialog,
    handleTransitionDialog,
  } = usePayrollDialogs({
    canManageTerms,
    currency,
    earningTypes,
    employees,
    mutate: () => void mutate(),
    organizationSlug,
    terms,
  });

  if (loading || !payroll) return <LinearProgress />;

  const { staffMeals, statements, undrafted } = payroll;

  const drafts = statements.filter(({ status }) => status === "draft");
  const reviewed = statements.filter(({ status }) => status === "reviewed");
  const reviewable = drafts.filter(({ snapshot }) => !snapshot.blockers.length);

  const activeStep =
    undrafted.length || !statements.length
      ? 0
      : drafts.length
        ? 1
        : reviewed.length
          ? 2
          : PAYROLL_STEPS.length;

  const paidOn = statements.find(({ paidOn }) => paidOn)?.paidOn;

  const statementActions = (
    statement: PayrollStatementListItem,
  ): ActionListItem["actions"] => {
    const { employeeId, month, reason, snapshot, status } = statement;
    const blocked = !!snapshot.blockers.length;

    return [
      ...(canManage && status !== "published"
        ? [
            blocked
              ? {
                  label: tAttendance("payroll.actions.resolve"),
                  onClick: () => handleBlockersDialog(statement),
                }
              : {
                  label: tAttendance(
                    `payroll.actions.${status === "draft" ? "review" : "publish"}`,
                  ),
                  onClick: () =>
                    handleTransitionDialog(
                      [statement],
                      status === "draft" ? "review" : "publish",
                    ),
                  variant: "contained" as const,
                },
          ]
        : []),
      ...(canCreate && status === "draft"
        ? [
            {
              label: tAttendance("payroll.recalculate"),
              onClick: () => void handleDraftDialog(month, employeeId, reason),
            },
          ]
        : []),
      {
        label: tAttendance("payslips.view"),
        onClick: () => showPayslip(statement),
        variant: "text",
      },
    ];
  };

  const staffMealDetails = (employeeId: string): ActionListItem["details"] => {
    const meals = staffMeals.find((row) => row.employeeId === employeeId);
    if (!meals) return [];

    const { cost, nonDeductible, unpricedServings } = meals;

    return [
      tAttendance("payroll.staffMeals.cost", {
        amount: formatMoney(cost, currency),
      }),
      nonDeductible > 0 &&
        tAttendance("payroll.staffMeals.nonDeductible", {
          amount: formatMoney(nonDeductible, currency),
        }),
      unpricedServings > 0 &&
        tAttendance("payroll.staffMeals.unpriced", { count: unpricedServings }),
    ];
  };

  const items: ActionListItem[] = [
    ...undrafted.map(({ id, name }) => ({
      actions: canCreate
        ? [
            {
              label: tAttendance("payroll.actions.draft"),
              onClick: () => void handleDraftDialog(month, id),
            },
          ]
        : [],
      details: [tAttendance("payroll.undrafted"), ...staffMealDetails(id)],
      id,
      title: employeeLabels.get(id) ?? name,
    })),
    ...statements.map((statement) => {
      const { employeeId, employeeName, id, snapshot, status } = statement;

      return {
        actions: statementActions(statement),
        details: [
          `${tAttendance("net")} ${formatMoney(fromCents(snapshot.netCents), currency, { minimumFractionDigits: 2 })}`,
          snapshot.blockers.length && status !== "published"
            ? tAttendance("payroll.blockers", {
                count: snapshot.blockers.length,
              })
            : tAttendance(`payrollStatus.options.${status}`),
          ...staffMealDetails(employeeId),
        ],
        id,
        title: employeeLabels.get(employeeId) ?? employeeName,
      };
    }),
  ];

  const recordsPage = navItem(RECORDS_PATH);
  const settingsPage = navItem(SETTINGS_PATH);

  const buttonVariant = (step: number) =>
    activeStep === step ? "contained" : "outlined";

  return (
    <>
      <ReportMonthToolbar
        description={
          paidOn
            ? `${tAttendance("paidOn")} ${format.dateTime(dayjs.tz(paidOn, STORE_TIMEZONE).toDate(), "date")}`
            : ""
        }
        label={tAttendance("month")}
        month={month}
        onMonthChange={changeMonth}
      />
      {isPending && <LinearProgress />}
      <MissingPayrollSettings
        action={
          <Button color="inherit" href={settingsPage.to} size="small">
            {settingsPage.label}
          </Button>
        }
        missing={missingSettings}
      />
      <Card variant="outlined">
        <CardContent>
          <StepsStack>
            <Stepper activeStep={activeStep} alternativeLabel>
              {PAYROLL_STEPS.map((step) => (
                <Step key={step}>
                  <StepLabel>{tAttendance(`payroll.steps.${step}`)}</StepLabel>
                </Step>
              ))}
            </Stepper>
            <ButtonsStack direction="row">
              {canCreate && (undrafted.length > 0 || drafts.length > 0) && (
                <Button
                  onClick={() => void handleDraftDialog(month)}
                  variant={buttonVariant(0)}
                >
                  {tAttendance("payroll.draftAll")}
                </Button>
              )}
              {canManage && reviewable.length > 0 && (
                <Button
                  onClick={() => handleTransitionDialog(reviewable, "review")}
                  variant={buttonVariant(1)}
                >
                  {tAttendance("payroll.reviewAll", {
                    count: reviewable.length,
                  })}
                </Button>
              )}
              {canManage && reviewed.length > 0 && (
                <Button
                  onClick={() => handleTransitionDialog(reviewed, "publish")}
                  variant={buttonVariant(2)}
                >
                  {tAttendance("payroll.publishAll", {
                    count: reviewed.length,
                  })}
                </Button>
              )}
              {activeStep === PAYROLL_STEPS.length && (
                <Typography color="textSecondary">
                  {tAttendance("payroll.allPublished")}
                </Typography>
              )}
              {!items.length && (
                <Typography color="textSecondary">
                  {tAttendance("payroll.noEmployees")}
                </Typography>
              )}
            </ButtonsStack>
          </StepsStack>
        </CardContent>
      </Card>
      {!!items.length && (
        <ActionListCard items={items} title={tAttendance("employee")} />
      )}
      <ButtonsStack direction="row">
        <Button href={recordsPage.to} size="small">
          {recordsPage.label}
        </Button>
        {canManageTerms && (
          <Button onClick={() => handleTermsDialog()} size="small">
            {tAttendance("payrollTerms")}
          </Button>
        )}
        <Button
          onClick={() =>
            setDialog({
              content: (
                <EmployerSupplementDialog
                  currency={currency}
                  month={month}
                  organizationSlug={organizationSlug}
                />
              ),
              open: true,
              showConfirm: false,
              title: tAttendance("employerSupplement.label"),
            })
          }
          size="small"
        >
          {tAttendance("employerSupplement.label")}
        </Button>
      </ButtonsStack>
    </>
  );
};

export default Payroll;
