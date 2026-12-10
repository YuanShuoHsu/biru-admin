import { useEffect, useState } from "react";

export const useFullscreenContainer = () => {
  const [container] = useState(() =>
    typeof document === "undefined" ? undefined : document.createElement("div"),
  );

  useEffect(() => {
    if (!container) return;

    const place = () =>
      (document.fullscreenElement ?? document.body).append(container);

    place();
    document.addEventListener("fullscreenchange", place);

    return () => {
      document.removeEventListener("fullscreenchange", place);
      container.remove();
    };
  }, [container]);

  return container;
};
