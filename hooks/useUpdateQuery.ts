import { useSearchParams } from "next/navigation";
import { startTransition, useCallback, useOptimistic } from "react";

import { usePathname, useRouter } from "@/i18n/navigation";

export const useUpdateQuery = () => {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  // 上一次換頁還沒完成時 useSearchParams 仍是舊的，連續改兩個條件會蓋掉第一個
  // https://react.dev/reference/react/useOptimistic
  const [latestParams, setLatestParams] =
    useOptimistic<URLSearchParams>(searchParams);

  return useCallback(
    (values: Record<string, string>) => {
      const params = new URLSearchParams(latestParams);

      for (const [key, value] of Object.entries(values)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }

      startTransition(() => {
        setLatestParams(params);
        router.replace(`${pathname}?${params.toString()}`);
      });
    },
    [latestParams, pathname, router, setLatestParams],
  );
};
