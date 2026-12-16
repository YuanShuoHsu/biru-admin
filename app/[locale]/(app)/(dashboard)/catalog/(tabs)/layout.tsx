import RouteTabs from "@/components/RouteTabs";

const CatalogTabsLayout = ({ children }: { children: React.ReactNode }) => (
  <>
    <RouteTabs
      ariaLabel="catalog tabs"
      tabs={[{ path: "/catalog/sections" }]}
    />
    {children}
  </>
);

export default CatalogTabsLayout;
