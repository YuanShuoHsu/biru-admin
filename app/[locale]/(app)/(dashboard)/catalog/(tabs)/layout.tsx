import RouteTabs from "@/components/RouteTabs";

const CatalogTabsLayout = ({ children }: { children: React.ReactNode }) => (
  <>
    <RouteTabs
      ariaLabel="catalog tabs"
      tabs={[
        { path: "/catalog/sections" },
        { path: "/catalog/modifier-groups" },
      ]}
    />
    {children}
  </>
);

export default CatalogTabsLayout;
