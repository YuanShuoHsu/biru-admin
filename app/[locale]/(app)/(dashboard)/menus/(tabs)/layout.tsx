import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

import { Alert } from "@mui/material";

const MenusTabsLayout = ({ children }: { children: React.ReactNode }) => {
  const tMenus = useTranslations("menus");

  return (
    <>
      <RouteTabs
        ariaLabel={tMenus("label")}
        tabs={[
          { path: "/menus/listings" },
          { path: "/menus/sections" },
          { path: "/menus/modifiers" },
        ]}
      />
      <Alert severity="info">{tMenus("catalogNotice")}</Alert>
      {children}
    </>
  );
};

export default MenusTabsLayout;
