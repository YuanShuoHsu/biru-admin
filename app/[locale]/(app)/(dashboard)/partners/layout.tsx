import PlatformAdminGate from "@/components/PlatformAdminGate";

const PartnersLayout = ({ children }: { children: React.ReactNode }) => (
  <>
    <PlatformAdminGate />
    {children}
  </>
);

export default PartnersLayout;
