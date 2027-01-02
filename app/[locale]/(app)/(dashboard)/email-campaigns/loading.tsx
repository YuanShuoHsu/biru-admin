import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const EmailCampaignsLoading = () => (
  <>
    <ToolbarSkeleton descriptionHeight={40} />
    <DataGridSkeleton />
  </>
);

export default EmailCampaignsLoading;
