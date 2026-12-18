import { Suspense } from "react";

import BackButton from "@/components/BackButton";

import { Skeleton } from "@mui/material";

import { toLocalPath } from "@/utils/href";

interface LegalBackButtonProps {
  searchParams: Promise<{ back?: string; redirectTo?: string }>;
}

const SearchParamsBackButton = async ({
  searchParams,
}: LegalBackButtonProps) => {
  const { back, redirectTo } = await searchParams;

  const safeBack = toLocalPath(back) ?? "/";
  const safeRedirectTo = toLocalPath(redirectTo);

  return <BackButton back={safeBack} redirectTo={safeRedirectTo} />;
};

const LegalBackButton = ({ searchParams }: LegalBackButtonProps) => (
  <Suspense
    fallback={
      <Skeleton variant="rounded">
        <BackButton back="/" />
      </Skeleton>
    }
  >
    <SearchParamsBackButton searchParams={searchParams} />
  </Suspense>
);

export default LegalBackButton;
