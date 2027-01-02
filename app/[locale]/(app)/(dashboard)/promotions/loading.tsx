import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const PromotionsLoading = () => (
  <>
    <ToolbarSkeleton descriptionHeight={40} widths={[96]} />
    <DataGridSkeleton />
  </>
);

export default PromotionsLoading;
