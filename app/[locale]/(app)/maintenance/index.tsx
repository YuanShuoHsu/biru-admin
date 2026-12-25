"use client";

import { useTranslations } from "next-intl";

import { useStorefrontHref } from "@/hooks/useAuth";

import { Link, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
}));

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const Maintenance = () => {
  const storefrontHref = useStorefrontHref();

  const tAuth = useTranslations("auth");
  const tMaintenance = useTranslations("maintenance");

  return (
    <StyledStack>
      <StyledTypography color="primary" variant="h4">
        {tMaintenance("title")}
      </StyledTypography>
      <Link href={storefrontHref("/game")}>{tAuth("game.label")}</Link>
    </StyledStack>
  );
};

export default Maintenance;
