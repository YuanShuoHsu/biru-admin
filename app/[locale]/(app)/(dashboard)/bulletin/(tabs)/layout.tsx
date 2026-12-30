import { SWRConfig } from "swr";

import BulletinTabs from "./BulletinTabs";

import { getDefaultMemberRoleFallback } from "@/utils/session";

const BulletinTabsLayout = async ({
  children,
}: {
  children: React.ReactNode;
}) => (
  <>
    <SWRConfig value={{ fallback: await getDefaultMemberRoleFallback() }}>
      <BulletinTabs />
    </SWRConfig>
    {children}
  </>
);

export default BulletinTabsLayout;
