"use client";

import { useTranslations } from "next-intl";

import {
  StyledCardActions,
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { query } from "@/constants/query";

import { useStorefrontHref } from "@/hooks/useAuth";

import { Button, Card, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { getHref } from "@/utils/href";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

interface AuthNoAccessProps {
  email: string;
  redirectTo?: string;
}

const AuthNoAccess = ({ email, redirectTo }: AuthNoAccessProps) => {
  const tAuth = useTranslations("auth");
  const storefrontHref = useStorefrontHref();

  const signInHref = getHref("/auth/sign-in", {
    [query.redirectTo]: redirectTo,
  });

  return (
    <Card>
      <StyledCardHeader
        title={
          <StyledTypography align="center" color="primary" variant="h6">
            {tAuth("noAccess.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <Typography>
          {tAuth.rich("noAccess.description", {
            bold: (chunks) => <strong>{chunks}</strong>,
            email,
          })}
        </Typography>
      </StyledCardContent>
      <StyledCardActions disableSpacing>
        <Button fullWidth href={signInHref} size="large" variant="contained">
          {tAuth("noAccess.signInWithAnotherAccount")}
        </Button>
        <Button
          fullWidth
          href={storefrontHref("")}
          size="large"
          variant="outlined"
        >
          {tAuth("noAccess.goToStorefront")}
        </Button>
      </StyledCardActions>
    </Card>
  );
};

export default AuthNoAccess;
