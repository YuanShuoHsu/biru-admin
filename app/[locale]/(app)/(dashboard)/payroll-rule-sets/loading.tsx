import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const PayrollRuleSetsLoading = () => (
  <>
    <ToolbarSkeleton widths={[161]} />
    <DataGridSkeleton />
  </>
);

export default PayrollRuleSetsLoading;
