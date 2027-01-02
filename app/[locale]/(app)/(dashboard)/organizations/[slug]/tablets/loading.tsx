import CardSkeletons from "@/components/CardSkeletons";
import DataGridSkeleton from "@/components/DataGridSkeleton";
import ToolbarSkeleton from "@/components/ToolbarSkeleton";

const OrganizationsSlugTabletsLoading = () => (
  <>
    <ToolbarSkeleton />
    <CardSkeletons
      heights={[
        { xs: 88, sm: 48 },
        { xs: 555, sm: 259 },
      ]}
    />
    <DataGridSkeleton />
  </>
);

export default OrganizationsSlugTabletsLoading;
