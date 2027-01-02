import CardSkeletons from "@/components/CardSkeletons";
import DataGridSkeleton from "@/components/DataGridSkeleton";

const CustomerMilestonesLoading = () => (
  <>
    <CardSkeletons heights={[{ xs: 40, sm: 20 }]} />
    <DataGridSkeleton />
  </>
);

export default CustomerMilestonesLoading;
