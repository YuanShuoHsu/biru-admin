"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useFieldsDialog } from "@/hooks/useFieldsDialog";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";

import { useRouter } from "@/i18n/navigation";

import {
  Button,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyWithholdingCertificate } from "@/types/attendance";

import { fromCents, payrollPath } from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const CertificateListItem = styled(ListItem)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface CertificatesCardProps {
  certificates: MyWithholdingCertificate[];
  currency: string;
  organizationSlug: string;
}

const CertificatesCard = ({
  certificates,
  currency,
  organizationSlug,
}: CertificatesCardProps) => {
  const showFields = useFieldsDialog();

  const tAttendance = useTranslations("attendance");

  const format = useFormatter();

  const router = useRouter();

  const titleOf = ({ kind, paymentDate, year }: MyWithholdingCertificate) =>
    kind === "nonResident" && paymentDate
      ? tAttendance("withholding.paymentCertificateTitle", {
          date: format.dateTime(
            dayjs.tz(paymentDate, STORE_TIMEZONE).toDate(),
            "date",
          ),
        })
      : tAttendance("withholding.certificateTitle", { year });

  const handleRequest = async ({ year }: MyWithholdingCertificate) => {
    try {
      await fetcher(
        payrollPath(
          organizationSlug,
          "me",
          `withholding-certificates/${year}/request`,
        ),
        { method: "POST" },
      );

      enqueueSnackbar(tAttendance("withholding.requested", { year }), {
        variant: "success",
      });

      router.refresh();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), {
        variant: "error",
      });
    }
  };

  const formatMoney = useFormatMoney();

  const monthFormat = useMonthFormat();

  const money = (cents: string) =>
    formatMoney(fromCents(cents), currency, { minimumFractionDigits: 0 });

  const netCents = (totalCents: string, taxCents: string) =>
    (BigInt(totalCents) - BigInt(taxCents)).toString();

  const fieldsOf = (certificate: MyWithholdingCertificate) => {
    const salaryNet = netCents(
      certificate.salaryCents,
      certificate.salaryWithholdingCents,
    );

    return [
      [tAttendance("withholding.unit.fields.name"), certificate.unit.name],
      [
        tAttendance("withholding.unit.fields.businessNumber"),
        certificate.unit.businessNumber,
      ],
      [
        tAttendance("withholding.unit.fields.address"),
        certificate.unit.address,
      ],
      [
        tAttendance("withholding.unit.fields.agentName"),
        certificate.unit.agentName,
      ],
      [tAttendance("withholding.recipient"), certificate.employeeName],
      [
        tAttendance(
          certificate.idType === "0"
            ? "withholding.taxId"
            : "withholding.residentCertificateId",
        ),
        certificate.taxId,
      ],
      [tAttendance("withholding.address"), certificate.address],
      [
        tAttendance("withholding.period"),
        `${dayjs(certificate.periodFrom, "YYYY-MM").format(monthFormat)}–${dayjs(certificate.periodTo, "YYYY-MM").format(monthFormat)}`,
      ],
      [
        tAttendance("withholding.formats.salary"),
        tAttendance("withholding.amountSummary", {
          net: money(salaryNet),
          tax: money(certificate.salaryWithholdingCents),
          total: money(certificate.salaryCents),
        }),
      ],
      [
        tAttendance("withholding.amounts.voluntaryPensionCents"),
        money(certificate.voluntaryPensionCents),
      ],
      ...(BigInt(certificate.retirementIncomeCents) > BigInt(0)
        ? [
            [
              tAttendance("withholding.formats.retirement"),
              tAttendance("withholding.amountSummary", {
                net: money(
                  netCents(
                    certificate.retirementIncomeCents,
                    certificate.retirementWithholdingCents,
                  ),
                ),
                tax: money(certificate.retirementWithholdingCents),
                total: money(certificate.retirementIncomeCents),
              }),
            ],
          ]
        : []),
    ];
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6">{tAttendance("withholding.label")}</Typography>
        {certificates.length ? (
          <List aria-label={tAttendance("withholding.label")} disablePadding>
            {certificates.map((certificate, index) => (
              <CertificateListItem
                disableGutters
                divider={index < certificates.length - 1}
                key={certificate.paymentDate ?? certificate.year}
              >
                <ListItemText primary={titleOf(certificate)} />
                <ActionsStack direction="row">
                  {!certificate.requested && (
                    <Button
                      onClick={() => handleRequest(certificate)}
                      size="small"
                    >
                      {tAttendance("withholding.request")}
                    </Button>
                  )}
                  <Button
                    onClick={() =>
                      showFields(titleOf(certificate), fieldsOf(certificate))
                    }
                    size="small"
                  >
                    {tAttendance("withholding.view")}
                  </Button>
                </ActionsStack>
              </CertificateListItem>
            ))}
          </List>
        ) : (
          <Typography color="textSecondary">
            {tAttendance("withholding.noMine")}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
};

export default CertificatesCard;
