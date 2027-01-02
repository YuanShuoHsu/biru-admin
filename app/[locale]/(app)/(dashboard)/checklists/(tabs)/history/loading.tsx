import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const ChecklistHistoryLoading = () => (
  <>
    <ToolbarSkeleton height={56} widths={[246, 246, 160, 160, 160]} />
    <DataGridSkeleton />
  </>
);

export default ChecklistHistoryLoading;
