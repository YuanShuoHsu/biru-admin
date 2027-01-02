import CardSkeletons from "@/components/CardSkeletons";
import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const PrepaidReportsLoading = () => (
  <>
    <ToolbarSkeleton descriptionHeight={20} height={56} widths={[246]} />
    <CardSkeletons heights={[{ xs: 132, sm: 52 }]} />
    <DataGridSkeleton />
  </>
);

export default PrepaidReportsLoading;
