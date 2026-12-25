"use client";

import { useEffect } from "react";

import { useRouter } from "@/i18n/navigation";

const REFRESH_INTERVAL_MS = 60_000;

// https://nextjs.org/docs/app/api-reference/functions/use-router
const RefreshOnReturn = () => {
  const router = useRouter();

  useEffect(() => {
    let refreshedAt = Date.now();

    const refresh = () => {
      if (
        document.visibilityState !== "visible" ||
        // 離線時 router.refresh() 會改成整頁導向，畫面變成瀏覽器的錯誤頁
        !navigator.onLine ||
        Date.now() - refreshedAt < REFRESH_INTERVAL_MS
      )
        return;

      refreshedAt = Date.now();
      router.refresh();
    };

    document.addEventListener("visibilitychange", refresh);

    return () => document.removeEventListener("visibilitychange", refresh);
  }, [router]);

  return null;
};

export default RefreshOnReturn;
