import { useEffect, useRef, useState } from "react";

const HALF_VISIBLE = 0.5;

export const useCountBelow = <T extends HTMLElement>(
  childKeys: string,
  root: "self" | "viewport",
) => {
  const [count, setCount] = useState(0);

  const listRef = useRef<T>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const below = new Set<Element>();
    // https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver/rootMargin
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { intersectionRatio, target } of entries)
          if (intersectionRatio < HALF_VISIBLE) below.add(target);
          else below.delete(target);
        setCount(below.size);
      },
      {
        root: root === "self" ? list : null,
        // 往上延伸，捲過的才不會被當成還在下面
        rootMargin: "1000000px 0px 0px 0px",
        threshold: HALF_VISIBLE,
      },
    );
    for (const child of list.children) observer.observe(child);

    return () => observer.disconnect();
  }, [childKeys, root]);

  return { count, listRef };
};
