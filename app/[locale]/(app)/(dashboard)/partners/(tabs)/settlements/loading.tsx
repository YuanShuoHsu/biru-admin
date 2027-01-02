import CardSkeletons from "@/components/CardSkeletons";
import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const PartnerSettlementsLoading = () => (
  <>
    <ToolbarSkeleton height={56} widths={[246]} />
    <CardSkeletons heights={[{ xs: 60, sm: 40 }]} />
    <DataGridSkeleton />
  </>
);

export default PartnerSettlementsLoading;
