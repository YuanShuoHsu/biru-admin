import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

import { Alert } from "@mui/material";

const MenusTabsLayout = ({ children }: { children: React.ReactNode }) => {
  const tMenus = useTranslations("menus");

  return (
    <>
      <RouteTabs
        ariaLabel="menu tabs"
        tabs={[
          { path: "/menus/listings" },
          { path: "/menus/sections" },
          { path: "/menus/modifier-groups" },
        ]}
      />
      <Alert severity="info">{tMenus("catalogNotice")}</Alert>
      {children}
    </>
  );
};

export default MenusTabsLayout;
