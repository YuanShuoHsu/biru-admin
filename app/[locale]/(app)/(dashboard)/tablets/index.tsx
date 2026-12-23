"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

import {
  Card,
  CardHeader,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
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
      <CardHeader title={tTablets("pairing.selectStore")} />
      <List disablePadding>
        {organizations.map(({ id, name, slug }) => (
          <ListItem disablePadding key={id}>
            <ListItemButton
              component={Link}
              href={getHref(`/organizations/${slug}/tablets`, { code })}
            >
              <ListItemText primary={name} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Card>
  );
};

export default Tablets;
