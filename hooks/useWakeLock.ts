// https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API

"use client";

import { useEffect } from "react";

export const useWakeLock = (enabled = true) => {
  useEffect(() => {
    if (!enabled || !("wakeLock" in navigator)) return;

    let active = true;
    let sentinel: WakeLockSentinel | undefined;

    const requestWakeLock = async () => {
      if (document.visibilityState !== "visible") return;

      const requested = await navigator.wakeLock
        .request("screen")
        .catch(() => undefined);

      if (active) sentinel = requested;
      else void requested?.release();
    };

    void requestWakeLock();
    document.addEventListener("visibilitychange", requestWakeLock);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", requestWakeLock);
      void sentinel?.release();
    };
  }, [enabled]);
};
