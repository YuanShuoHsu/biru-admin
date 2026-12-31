import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

const PrepaidTabsLayout = ({ children }: { children: React.ReactNode }) => {
  const tPrepaid = useTranslations("prepaid");

  return (
    <>
      <RouteTabs
        ariaLabel={tPrepaid("label")}
        tabs={[
          { path: "/prepaid/plans" },
          { path: "/prepaid/purchases" },
          { path: "/prepaid/reports" },
        ]}
      />
      {children}
    </>
  );
};

export default PrepaidTabsLayout;
