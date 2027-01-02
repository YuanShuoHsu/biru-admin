import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const PartnersLoading = () => (
  <>
    <ToolbarSkeleton descriptionHeight={40} />
    <DataGridSkeleton />
  </>
);

export default PartnersLoading;
