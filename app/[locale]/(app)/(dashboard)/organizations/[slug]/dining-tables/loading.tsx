import CardSkeletons from "@/components/CardSkeletons";
import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const OrganizationsSlugDiningTablesLoading = () => (
  <>
    <CardSkeletons heights={[{ xs: 68, sm: 48 }]} />
    <ToolbarSkeleton widths={[96, 122, 122]} />
    <DataGridSkeleton />
  </>
);

export default OrganizationsSlugDiningTablesLoading;
