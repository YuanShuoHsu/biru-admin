import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

const PointsTabsLayout = ({ children }: { children: React.ReactNode }) => {
  const tOrganizations = useTranslations("organizations");

  return (
    <>
      <RouteTabs
        ariaLabel={tOrganizations("points.label")}
        tabs={[{ path: "/points/settings" }, { path: "/points/reports" }]}
      />
      {children}
    </>
  );
};

export default PointsTabsLayout;
