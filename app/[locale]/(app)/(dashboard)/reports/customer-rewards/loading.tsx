"use client";

import CardSkeletons from "@/components/CardSkeletons";
import DetailsCardSkeleton from "@/components/DetailsCardSkeleton";

import { useSession } from "@/hooks/useSession";

const CustomerRewardsLoading = () => {
  const isPlatformAdmin = useSession()?.user.role === "admin";

  return (
    <>
      <CardSkeletons heights={[32]} />
      <DetailsCardSkeleton />
      {isPlatformAdmin && (
        <>
          <CardSkeletons heights={[32]} />
          <DetailsCardSkeleton />
        </>
      )}
    </>
  );
};

export default CustomerRewardsLoading;
