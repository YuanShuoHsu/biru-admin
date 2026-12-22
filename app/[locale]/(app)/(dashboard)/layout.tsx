import LowStockAlerts from "./LowStockAlerts";
import PushNotifications from "./PushNotifications";
import { DashboardStack, HeaderStack } from "./styled";

import { verifyAdminAccess } from "@/utils/session";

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
  await verifyAdminAccess();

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
      <PushNotifications />
    </DashboardStack>
  );
};

export default DashboardLayout;
