import LowStockAlerts from "./LowStockAlerts";
import { DashboardStack, HeaderStack } from "./styled";

import { redirectWithoutAdminAccess } from "@/utils/session";

interface DashboardLayoutProps extends LayoutProps<"/[locale]"> {
  breadcrumb: React.ReactNode;
  subheader: React.ReactNode;
  toolbar: React.ReactNode;
}

const DashboardLayout = async ({
  breadcrumb,
  children,
  subheader,
  toolbar,
}: DashboardLayoutProps) => {
  await redirectWithoutAdminAccess();

  return (
    // https://nextjs.org/docs/app/guides/interactive-apps#step-3-filter-with-pending-feedback
    <DashboardStack className="group">
      <HeaderStack direction="row">
        {breadcrumb}
        {toolbar}
      </HeaderStack>
      {subheader}
      {children}
      <LowStockAlerts />
    </DashboardStack>
  );
};

export default DashboardLayout;
