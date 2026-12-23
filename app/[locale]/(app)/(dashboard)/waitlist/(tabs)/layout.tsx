"use client";

import { useTranslations } from "next-intl";

import WaitlistControls from "../WaitlistControls";

import RouteTabs from "@/components/RouteTabs";

const WaitlistTabsLayout = ({ children }: { children: React.ReactNode }) => {
  const tWaitlist = useTranslations("waitlist");

  return (
    <>
      <WaitlistControls />
      <RouteTabs
        ariaLabel={tWaitlist("label")}
        tabs={[{ path: "/waitlist/board" }, { path: "/waitlist/list" }]}
      />
      {children}
    </>
  );
};

export default WaitlistTabsLayout;
