import { Suspense } from "react";

import BackButton from "@/components/BackButton";

import { Skeleton } from "@mui/material";

interface LegalBackButtonProps {
  searchParams: Promise<{ back?: string; redirectTo?: string }>;
}

const SearchParamsBackButton = async ({
  searchParams,
}: LegalBackButtonProps) => {
  const { back, redirectTo } = await searchParams;

  const safeBack =
    typeof back === "string" && back.startsWith("/") ? back : "/";
  const safeRedirectTo =
    typeof redirectTo === "string" && redirectTo.startsWith("/")
      ? redirectTo
      : undefined;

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
