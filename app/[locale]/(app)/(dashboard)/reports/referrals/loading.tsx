"use client";

import CardSkeletons from "@/components/CardSkeletons";
import DetailsCardSkeleton from "@/components/DetailsCardSkeleton";

import { useSession } from "@/hooks/useSession";

const ReferralsLoading = () => {
  const isPlatformAdmin = useSession()?.user.role === "admin";

  return (
    <>
      {isPlatformAdmin && (
        <>
          <CardSkeletons heights={[32]} />
          <DetailsCardSkeleton />
        </>
      )}
      <CardSkeletons heights={[56, 240, 20]} />
    </>
  );
};

export default ReferralsLoading;
