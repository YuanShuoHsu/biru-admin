import CardSkeletons from "@/components/CardSkeletons";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const PartnerReportLoading = () => (
  <>
    <ToolbarSkeleton height={56} widths={[246]} />
    <CardSkeletons heights={[{ xs: 60, sm: 20 }, 240]} />
  </>
);

export default PartnerReportLoading;
