import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const PartnerCommissionPlansLoading = () => (
  <>
    <ToolbarSkeleton descriptionHeight={40} />
    <DataGridSkeleton />
  </>
);

export default PartnerCommissionPlansLoading;
