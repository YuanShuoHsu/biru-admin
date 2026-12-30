import EcpayAttentionToolbar from "@/components/EcpayAttentionToolbar";
import InvoicePrinterStatusChip from "@/components/InvoicePrinterStatusChip";
import LabelPrinterStatusChip from "@/components/LabelPrinterStatusChip";
import ManualPrintButton from "@/components/ManualPrintButton";
import OrganizationSelectToolbar from "@/components/OrganizationSelectToolbar";
import PrepEstimateChip from "@/components/PrepEstimateChip";

interface ToolbarOrdersListPageProps {
  searchParams: Promise<{ organization?: string }>;
}

const ToolbarOrdersListPage = async ({
  searchParams,
}: ToolbarOrdersListPageProps) => {
  const { organization = "" } = await searchParams;

  return (
    <>
      <EcpayAttentionToolbar searchParams={searchParams} />
      <PrepEstimateChip organizationSlug={organization} />
      <InvoicePrinterStatusChip organizationSlug={organization} />
      <LabelPrinterStatusChip organizationSlug={organization} />
      <ManualPrintButton organizationSlug={organization} />
      <OrganizationSelectToolbar searchParams={searchParams} />
    </>
  );
};

export default ToolbarOrdersListPage;
