"use client";

import { useTranslations } from "next-intl";

import OrganizationSelectOption from "@/components/OrganizationSelectOption";

import { Link } from "@/i18n/navigation";

import {
  Card,
  CardHeader,
  List,
  ListItem,
  ListItemButton,
} from "@mui/material";

import type { Organization } from "@/types/organizations";

import { getHref } from "@/utils/href";

interface TabletsProps {
  code?: string;
  organizations: Pick<Organization, "id" | "name" | "slug">[];
}

const Tablets = ({ code, organizations }: TabletsProps) => {
  const tTablets = useTranslations("organizations.tablets");

  return (
    <Card>
      <CardHeader
        slotProps={{ title: { component: "h2", variant: "h6" } }}
        title={tTablets("pairing.selectStore")}
      />
      <List disablePadding>
        {organizations.map((organization) => (
          <ListItem disablePadding key={organization.id}>
            <ListItemButton
              component={Link}
              href={getHref(`/organizations/${organization.slug}/tablets`, {
                code,
              })}
            >
              <OrganizationSelectOption organization={organization} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Card>
  );
};

export default Tablets;
