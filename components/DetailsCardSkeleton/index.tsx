"use client";

import ToolbarSkeleton from "@/components/ToolbarSkeleton";

import { Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledSkeleton = styled(Skeleton)({
  flex: 1,
  height: "auto",
});

const DetailsCardSkeleton = () => (
  <>
    <ToolbarSkeleton />
    <StyledSkeleton aria-busy variant="rounded" />
  </>
);

export default DetailsCardSkeleton;
