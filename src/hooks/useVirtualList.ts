import { useMemo } from "react";

interface VirtualListOptions {
  itemHeight: number;
  viewportHeight: number;
  scrollTop: number;
  overscan?: number;
  total: number;
}

export function useVirtualList({ itemHeight, viewportHeight, scrollTop, overscan = 8, total }: VirtualListOptions) {
  return useMemo(() => {
    const visibleCount = Math.ceil(viewportHeight / itemHeight);
    const start = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const end = Math.min(total, start + visibleCount + overscan * 2);

    return {
      start,
      end,
      offsetY: start * itemHeight,
      totalHeight: total * itemHeight
    };
  }, [itemHeight, overscan, scrollTop, total, viewportHeight]);
}
