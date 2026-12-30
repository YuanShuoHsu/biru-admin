"use client";

import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

const DashboardTabs = () => {
  const tDashboard = useTranslations("dashboard");

  return (
    <RouteTabs
      ariaLabel={tDashboard("label")}
      tabs={[
        { label: tDashboard("tabs.today"), path: "/dashboard" },
        { path: "/dashboard/stats" },
      ]}
    />
  );
};

export default DashboardTabs;
