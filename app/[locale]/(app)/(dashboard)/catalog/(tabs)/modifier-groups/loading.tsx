import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const CatalogModifierGroupsLoading = () => (
  <>
    <ToolbarSkeleton widths={[122, 64]} />
    <DataGridSkeleton />
  </>
);

export default CatalogModifierGroupsLoading;
