import { RefObject, useEffect, useState } from "react";

export function useResizeObserver<T extends HTMLElement>(ref: RefObject<T>) {
  const [rect, setRect] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!ref.current) return;

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setRect({ width, height });
    });

    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);

  return rect;
}
