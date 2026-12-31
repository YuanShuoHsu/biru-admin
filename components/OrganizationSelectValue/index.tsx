"use client";

import OrganizationSelectStatusChip from "@/components/OrganizationSelectStatusChip";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { Organization, OrganizationResponse } from "@/types/organizations";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),

  "& .MuiChip-root": {
    flexShrink: 0,
    marginBlock: theme.spacing(-0.5),
  },
}));

interface OrganizationSelectValueProps {
  organization: Pick<Organization | OrganizationResponse, "id" | "name"> &
    Partial<Pick<Organization | OrganizationResponse, "closedAt">>;
}

const OrganizationSelectValue = ({
  organization,
}: OrganizationSelectValueProps) => (
  <StyledStack direction="row">
    <Typography component="span" noWrap variant="inherit">
      {organization.name}
    </Typography>
    <OrganizationSelectStatusChip organization={organization} />
  </StyledStack>
);

export default OrganizationSelectValue;
