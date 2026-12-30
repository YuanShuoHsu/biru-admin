"use client";

import { useTranslations } from "next-intl";

import { Home, SearchOff } from "@mui/icons-material";
import { Button, Container, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
  paddingBlock: theme.spacing(8),
  textAlign: "center",
}));

const NotFoundCard = () => {
  const tCommon = useTranslations("common");

  return (
    <Container maxWidth="sm">
      <StyledStack>
        <SearchOff color="disabled" fontSize="large" />
        <Typography component="h1" variant="h5">
          {tCommon("notFound.title")}
        </Typography>
        <Typography color="textSecondary" variant="body1">
          {tCommon("notFound.description")}
        </Typography>
        <Button href="/" startIcon={<Home />} variant="contained">
          {tCommon("notFound.home")}
        </Button>
      </StyledStack>
    </Container>
  );
};

export default NotFoundCard;
