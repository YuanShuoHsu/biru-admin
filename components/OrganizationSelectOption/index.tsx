"use client";

import OrganizationSelectStatusChip from "@/components/OrganizationSelectStatusChip";

import { usePublicOrganizations } from "@/hooks/organizations";
import { useStoreAddress } from "@/hooks/useStoreAddress";

import { ListItemText, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { Organization, OrganizationResponse } from "@/types/organizations";

const StyledStack = styled(Stack)(({ theme }) => ({
  minWidth: 0,
  flex: 1,
  alignItems: "center",
  gap: theme.spacing(2),
  whiteSpace: "normal",
  overflowWrap: "anywhere",
}));

interface OrganizationSelectOptionProps {
  organization: Pick<Organization | OrganizationResponse, "id" | "name"> &
    Partial<Pick<Organization | OrganizationResponse, "closedAt">>;
}

const OrganizationSelectOption = ({
  organization,
}: OrganizationSelectOptionProps) => {
  const getStoreAddress = useStoreAddress();

  const { data: organizations } = usePublicOrganizations();
  const store = organizations?.find(({ id }) => id === organization.id);

  return (
    <StyledStack direction="row">
      <ListItemText
        primary={organization.name}
        secondary={store && getStoreAddress(store)}
      />
      <OrganizationSelectStatusChip organization={organization} />
    </StyledStack>
  );
};

export default OrganizationSelectOption;
