"use client";

import { useTranslations } from "next-intl";
import { useParams, useSearchParams } from "next/navigation";
import useSWR from "swr";

import NotFoundCard from "@/components/NotFoundCard";

import { useJoinOrganization } from "@/hooks/useJoinOrganization";
import { useSession } from "@/hooks/useSession";

import { PersonAdd, Store } from "@mui/icons-material";
import { Button, Container, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  MyOrganization,
  OrganizationResponse,
} from "@/types/organizations";

import { fetcher } from "@/utils/fetcher";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
  paddingBlock: theme.spacing(8),
  textAlign: "center",
}));

const OrganizationNotFound = () => {
  const { slug } = useParams<{ slug?: string }>();
  const organizationSlug = useSearchParams().get("organization") || slug;

  const isPlatformAdmin = useSession()?.user.role === "admin";

  const tOrganizations = useTranslations("organizations");

  const canJoin = isPlatformAdmin && !!organizationSlug;

  const { data: joinedOrganizations, isLoading: isLoadingJoined } = useSWR<
    MyOrganization[]
  >(canJoin && "/api/users/me/organizations", fetcher);
  const { data: organizations, isLoading } = useSWR<OrganizationResponse[]>(
    canJoin && "/api/organizations",
    fetcher,
  );

  const handleJoin = useJoinOrganization(() => window.location.reload());

  if (isLoading || isLoadingJoined) return null;

  const organization = organizations?.find(
    ({ slug }) => slug === organizationSlug,
  );

  if (
    !organization ||
    !joinedOrganizations ||
    joinedOrganizations.some(({ id }) => id === organization.id)
  )
    return <NotFoundCard />;

  return (
    <Container maxWidth="sm">
      <StyledStack>
        <Store color="disabled" fontSize="large" />
        <Typography component="h1" variant="h5">
          {tOrganizations("notJoined.title", { name: organization.name })}
        </Typography>
        <Typography color="textSecondary" variant="body1">
          {tOrganizations("notJoined.description")}
        </Typography>
        <Button
          onClick={() => handleJoin(organization)}
          startIcon={<PersonAdd />}
          variant="contained"
        >
          {tOrganizations("actions.joinAsPlatformAdmin.title")}
        </Button>
      </StyledStack>
    </Container>
  );
};

export default OrganizationNotFound;
