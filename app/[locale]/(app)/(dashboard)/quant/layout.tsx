import { notFound } from "next/navigation";

import PlatformAdminGate from "@/components/PlatformAdminGate";

const QuantLayout = ({ children }: { children: React.ReactNode }) => {
  if (!process.env.NEXT_PUBLIC_QUANT_URL) notFound();

  return (
    <>
      <PlatformAdminGate />
      {children}
    </>
  );
};

export default QuantLayout;
