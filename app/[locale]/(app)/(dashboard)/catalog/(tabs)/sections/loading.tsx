import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const CatalogSectionsLoading = () => (
  <>
    <ToolbarSkeleton widths={[96, 64]} />
    <DataGridSkeleton />
  </>
);

export default CatalogSectionsLoading;
