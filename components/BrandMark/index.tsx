"use client";

import Image from "next/image";

import { Box, Link, Typography, type TypographyProps } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledLink = styled(Link)(({ theme }) => ({
  minWidth: 0,
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const ImageBox = styled(Box)(({ theme }) => ({
  position: "relative",
  width: theme.spacing(4),
  height: theme.spacing(4),
  flexShrink: 0,
}));

const NameTypography = styled(Typography)<TypographyProps>(({ theme }) => ({
  [theme.breakpoints.down("sm")]: {
    fontSize: theme.typography.body1.fontSize,
  },
}));

interface BrandMarkProps {
  color?: TypographyProps["color"];
  href?: string;
}

const BrandMark = ({ color, href = "/" }: BrandMarkProps) => (
  <StyledLink color="inherit" href={href} underline="none">
    <ImageBox>
      <Image
        alt="biru coffee"
        draggable={false}
        fill
        loading="eager"
        sizes="32px"
        src="/icon-192x192.png"
      />
    </ImageBox>
    <NameTypography color={color} component="span" noWrap variant="h6">
      Biru Coffee
    </NameTypography>
  </StyledLink>
);

export default BrandMark;
