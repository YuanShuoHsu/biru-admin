import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const CatalogComboGroupsLoading = () => (
  <>
    <ToolbarSkeleton widths={[96, 96]} />
    <DataGridSkeleton />
  </>
);

export default CatalogComboGroupsLoading;
