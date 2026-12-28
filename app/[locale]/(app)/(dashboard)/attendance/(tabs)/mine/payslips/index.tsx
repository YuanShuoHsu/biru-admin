"use client";

import CertificatesCard from "./CertificatesCard";
import StatementsCard from "./StatementsCard";

import { useAttendancePages } from "@/hooks/useAttendancePages";

import type {
  MyWithholdingCertificate,
  PayrollStatementPage,
} from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import { payrollPath } from "@/utils/attendance";

interface PayslipsProps {
  certificates?: MyWithholdingCertificate[];
  loading?: boolean;
  organization?: Organization;
  statements?: PayrollStatementPage;
}

const Payslips = ({
  certificates,
  loading = false,
  organization,
  statements: initialStatements,
}: PayslipsProps) => {
  const currency = organization?.currency ?? "";
  const organizationSlug = organization?.slug ?? "";

  const { hasMore, loadingMore, onLoadMore, rows } = useAttendancePages(
    loading ? undefined : payrollPath(organizationSlug, "me", "statements"),
    {},
    initialStatements,
  );

  return (
    <>
      <StatementsCard
        currency={currency}
        hasMore={hasMore}
        loading={loading}
        loadingMore={loadingMore}
        onLoadMore={onLoadMore}
        statements={rows}
      />
      {certificates && (
        <CertificatesCard
          certificates={certificates}
          currency={currency}
          organizationSlug={organizationSlug}
        />
      )}
    </>
  );
};

export default Payslips;
