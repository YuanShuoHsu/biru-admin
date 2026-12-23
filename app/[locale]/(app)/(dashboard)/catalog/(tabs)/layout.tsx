import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

const CatalogTabsLayout = ({ children }: { children: React.ReactNode }) => {
  const tCatalog = useTranslations("catalog");

  return (
    <>
      <RouteTabs
        ariaLabel={tCatalog("label")}
        tabs={[
          { path: "/catalog/sections" },
          { path: "/catalog/modifier-groups" },
        ]}
      />
      {children}
    </>
  );
};

export default CatalogTabsLayout;
