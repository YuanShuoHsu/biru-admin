// https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API

"use client";

import { useEffect } from "react";

export const useWakeLock = (enabled = true) => {
  useEffect(() => {
    if (!enabled || !("wakeLock" in navigator)) return;

    let active = true;
    let requesting = false;
    let sentinel: WakeLockSentinel | undefined;

    const requestWakeLock = async () => {
      if (
        requesting ||
        (sentinel && !sentinel.released) ||
        document.visibilityState !== "visible"
      )
        return;

      requesting = true;
      sentinel = await navigator.wakeLock
        .request("screen")
        .catch(() => undefined);
      requesting = false;

      if (!active) void sentinel?.release();
    };

    void requestWakeLock();
    // Safari 沒有使用者手勢時會拒絕，點過畫面後要再請求一次
    document.addEventListener("pointerup", requestWakeLock);
    document.addEventListener("visibilitychange", requestWakeLock);

    return () => {
      active = false;
      document.removeEventListener("pointerup", requestWakeLock);
      document.removeEventListener("visibilitychange", requestWakeLock);
      void sentinel?.release();
    };
  }, [enabled]);
};
