import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const CatalogModifiersLoading = () => (
  <>
    <ToolbarSkeleton widths={[96, 96, 122]} />
    <DataGridSkeleton />
  </>
);

export default CatalogModifiersLoading;
