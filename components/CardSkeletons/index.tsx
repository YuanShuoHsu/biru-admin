"use client";

import { Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const CardSkeleton = styled(Skeleton, {
  shouldForwardProp: (prop) => prop !== "xs" && prop !== "sm",
})<{ sm: number; xs: number }>(({ sm, theme, xs }) => ({
  height: xs,
  flexShrink: 0,

  [theme.breakpoints.up("sm")]: {
    height: sm,
  },
}));

interface CardSkeletonsProps {
  heights: (number | { sm: number; xs: number })[];
}

const CardSkeletons = ({ heights }: CardSkeletonsProps) =>
  heights.map((height, index) => (
    <CardSkeleton
      aria-busy={index === 0}
      key={index}
      variant="rounded"
      {...(typeof height === "number" ? { sm: height, xs: height } : height)}
    />
  ));

export default CardSkeletons;
