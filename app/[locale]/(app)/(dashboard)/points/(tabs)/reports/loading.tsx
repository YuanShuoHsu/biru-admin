import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const PointReportsLoading = () => (
  <>
    <ToolbarSkeleton descriptionHeight={20} height={56} widths={[246]} />
    <DataGridSkeleton />
  </>
);

export default PointReportsLoading;
