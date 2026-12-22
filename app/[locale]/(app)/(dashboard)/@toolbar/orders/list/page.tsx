import EcpayAttentionToolbar from "@/components/EcpayAttentionToolbar";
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
      <EcpayAttentionToolbar searchParams={searchParams} />
      <PrepEstimateChip organizationSlug={organization} />
      <InvoicePrinterStatusChip organizationSlug={organization} />
      <OrganizationSelectToolbar searchParams={searchParams} />
    </>
  );
};

export default ToolbarOrdersListPage;
