import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const CatalogItemsLoading = () => (
  <>
    <ToolbarSkeleton widths={[96, 96]} />
    <DataGridSkeleton />
  </>
);

export default CatalogItemsLoading;
