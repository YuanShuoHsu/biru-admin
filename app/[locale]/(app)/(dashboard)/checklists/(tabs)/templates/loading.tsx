import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const ChecklistTemplatesLoading = () => (
  <>
    <ToolbarSkeleton widths={[109, 109]} />
    <DataGridSkeleton />
  </>
);

export default ChecklistTemplatesLoading;
