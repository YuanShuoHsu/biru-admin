import PlatformAdminGate from "@/components/PlatformAdminGate";

const PrepaidLayout = ({ children }: { children: React.ReactNode }) => (
  <>
    <PlatformAdminGate />
    {children}
  </>
);

export default PrepaidLayout;
