import CardSkeletons from "@/components/CardSkeletons";
import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const PrepaidPlansLoading = () => (
  <>
    <CardSkeletons heights={[84]} />
    <ToolbarSkeleton descriptionHeight={40} widths={[96]} />
    <DataGridSkeleton />
  </>
);

export default PrepaidPlansLoading;
