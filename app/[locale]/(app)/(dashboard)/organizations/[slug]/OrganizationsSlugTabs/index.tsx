"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { Suspense, use } from "react";

import RouteTabs from "@/components/RouteTabs";

import { countKeys } from "@/constants/organizations";

import { usePathname } from "@/i18n/navigation";

import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCountStore } from "@/providers/count-store-provider";

const ContentStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(2),
}));

interface TabAccess {
  canManageDeliveryPlatforms: boolean;
  canManageDiningTables: boolean;
  canManageEcpayMerchants: boolean;
  canManageTablets: boolean;
  canReadTaxRegistration: boolean;
  canUpdateOrganization: boolean;
}

type TabGroup = "ordering" | "payment" | "people" | "store";

type OrganizationTab = React.ComponentProps<
  typeof RouteTabs
>["tabs"][number] & {
  permission?: keyof TabAccess;
};

// https://nextjs.org/docs/app/getting-started/fetching-data#streaming-data-with-the-use-api
const PermittedRouteTabs = ({
  pendingInvitationCount,
  tabAccess,
}: {
  pendingInvitationCount?: Promise<number>;
  tabAccess?: Promise<TabAccess>;
}) => {
  const tOrganizations = useTranslations("organizations");

  const { slug } = useParams<{ slug: string }>();
  const pathname = usePathname();

  const access = tabAccess && use(tabAccess);
  const loadedInvitationCount =
    pendingInvitationCount && use(pendingInvitationCount);

  const { getCount } = useCountStore((state) => state);

  const pendingInvitations =
    getCount(countKeys.pendingInvitations) ?? loadedInvitationCount;

  const groups: { key: TabGroup; tabs: OrganizationTab[] }[] = [
    {
      key: "people",
      tabs: [
        { path: `/organizations/${slug}/members` },
        { path: `/organizations/${slug}/teams` },
        {
          badge: pendingInvitations,
          path: `/organizations/${slug}/invitations`,
        },
      ],
    },
    {
      key: "store",
      tabs: [
        { path: `/organizations/${slug}/location` },
        { path: `/organizations/${slug}/opening` },
        {
          path: `/organizations/${slug}/special-hours`,
          permission: "canUpdateOrganization",
        },
        { path: `/organizations/${slug}/review` },
        {
          path: `/organizations/${slug}/points`,
          permission: "canUpdateOrganization",
        },
      ],
    },
    {
      key: "ordering",
      tabs: [
        {
          path: `/organizations/${slug}/in-store`,
          permission: "canUpdateOrganization",
        },
        {
          path: `/organizations/${slug}/dining-tables`,
          permission: "canManageDiningTables",
        },
        { path: `/organizations/${slug}/menu-settings` },
        {
          path: `/organizations/${slug}/tablets`,
          permission: "canManageTablets",
        },
        {
          path: `/organizations/${slug}/delivery-platforms`,
          permission: "canManageDeliveryPlatforms",
        },
      ],
    },
    {
      key: "payment",
      tabs: [
        {
          path: `/organizations/${slug}/tax-registration`,
          permission: "canReadTaxRegistration",
        },
        {
          path: `/organizations/${slug}/ecpay-merchants`,
          permission: "canManageEcpayMerchants",
        },
      ],
    },
  ];

  const permittedGroups = groups
    .map(({ key, tabs }) => ({
      key,
      tabs: tabs.filter(
        ({ path, permission }) =>
          !permission ||
          (access ? access[permission] : pathname.startsWith(path)),
      ),
    }))
    .filter(({ tabs }) => tabs.length);

  const activeGroup =
    permittedGroups.find(({ tabs }) =>
      tabs.some(({ path }) => pathname.startsWith(path)),
    ) ?? permittedGroups[0];

  return (
    <div>
      <RouteTabs
        activePath={activeGroup.tabs[0].path}
        ariaLabel={tOrganizations("label")}
        tabs={permittedGroups.map(({ key, tabs }) => ({
          badge: key === "people" ? pendingInvitations : undefined,
          label: tOrganizations(`tabGroup.${key}`),
          path: tabs[0].path,
        }))}
      />
      <RouteTabs
        ariaLabel={tOrganizations(`tabGroup.${activeGroup.key}`)}
        key={activeGroup.key}
        tabs={activeGroup.tabs}
      />
    </div>
  );
};

interface OrganizationsSlugTabsProps {
  children: React.ReactNode;
  pendingInvitationCount: Promise<number>;
  tabAccess: Promise<TabAccess>;
}

const OrganizationsSlugTabs = ({
  children,
  pendingInvitationCount,
  tabAccess,
}: OrganizationsSlugTabsProps) => (
  <ContentStack>
    <Suspense fallback={<PermittedRouteTabs />}>
      <PermittedRouteTabs
        pendingInvitationCount={pendingInvitationCount}
        tabAccess={tabAccess}
      />
    </Suspense>
    {children}
  </ContentStack>
);

export default OrganizationsSlugTabs;
