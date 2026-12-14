import EcpayAttentionButton from "@/components/EcpayAttentionButton";
import InvoicePrinterStatusChip from "@/components/InvoicePrinterStatusChip";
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
      <EcpayAttentionButton organizationSlug={organization} />
      <PrepEstimateChip organizationSlug={organization} />
      <InvoicePrinterStatusChip organizationSlug={organization} />
      <OrganizationSelectToolbar searchParams={searchParams} />
    </>
  );
};

export default ToolbarOrdersListPage;
