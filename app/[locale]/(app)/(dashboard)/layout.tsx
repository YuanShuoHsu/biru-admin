import LowStockAlerts from "./LowStockAlerts";
import PushNotifications from "./PushNotifications";
import { DashboardStack, HeaderStack, SlotBox } from "./styled";

import LocationReplace from "@/components/LocationReplace";

import { getAdminAccessRedirect } from "@/utils/session";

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
  // 登入相關的頁面也用這個 layout，client 端換頁不會重新渲染它，用 redirect 會停在空白畫面
  // https://nextjs.org/docs/app/guides/authentication#layouts-and-auth-checks
  const redirectHref = await getAdminAccessRedirect();
  if (redirectHref) return <LocationReplace href={redirectHref} />;

  return (
    // https://nextjs.org/docs/app/guides/interactive-apps#step-3-filter-with-pending-feedback
    <DashboardStack className="group">
      <HeaderStack direction="row">
        <SlotBox>{breadcrumb}</SlotBox>
        {toolbar}
      </HeaderStack>
      <SlotBox>{subheader}</SlotBox>
      {children}
      <LowStockAlerts />
      <PushNotifications />
    </DashboardStack>
  );
};

export default DashboardLayout;
