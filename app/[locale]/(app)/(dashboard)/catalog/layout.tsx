import PlatformAdminGate from "@/components/PlatformAdminGate";

const CatalogLayout = ({ children }: { children: React.ReactNode }) => (
  <>
    <PlatformAdminGate />
    {children}
  </>
);

export default CatalogLayout;
