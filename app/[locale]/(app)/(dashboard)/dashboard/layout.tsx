import DashboardTabs from "./DashboardTabs";
import RefreshOnReturn from "./RefreshOnReturn";

const DashboardTabsLayout = ({ children }: { children: React.ReactNode }) => (
  <>
    <RefreshOnReturn />
    <DashboardTabs />
    {children}
  </>
);

export default DashboardTabsLayout;
