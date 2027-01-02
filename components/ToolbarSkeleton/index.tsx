"use client";

import { Skeleton, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const BUTTON_HEIGHT = 31;

const StyledStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

const DescriptionSkeleton = styled(Skeleton, {
  shouldForwardProp: (prop) => prop !== "xsHeight",
})<{ xsHeight: number }>(({ theme, xsHeight }) => ({
  height: xsHeight,
  width: "100%",

  [theme.breakpoints.up("sm")]: {
    height: 20,
    width: 320,
  },
}));

interface ToolbarSkeletonProps {
  descriptionHeight?: number;
  height?: number;
  widths?: number[];
}

const ToolbarSkeleton = ({
  descriptionHeight,
  height = BUTTON_HEIGHT,
  widths = [122],
}: ToolbarSkeletonProps) => (
  <StyledStack direction="row">
    {widths.map((width, index) => (
      <Skeleton height={height} key={index} variant="rounded" width={width} />
    ))}
    {descriptionHeight && (
      <DescriptionSkeleton variant="rounded" xsHeight={descriptionHeight} />
    )}
  </StyledStack>
);

export default ToolbarSkeleton;
