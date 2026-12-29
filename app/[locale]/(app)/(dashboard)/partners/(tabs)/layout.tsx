import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

const PartnersTabsLayout = ({ children }: { children: React.ReactNode }) => {
  const tPartners = useTranslations("partners");

  return (
    <>
      <RouteTabs
        ariaLabel={tPartners("label")}
        tabs={[
          { path: "/partners/list" },
          { path: "/partners/plans" },
          { path: "/partners/settlements" },
        ]}
      />
      {children}
    </>
  );
};

export default PartnersTabsLayout;
