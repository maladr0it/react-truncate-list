import { useEffect, useRef } from "react";
import type { TruncatedRowsProps } from "react-truncate-list";

// Give each list its own timer so a resize can't cancel another list's update.
export function useDebouncedResize(delay: number): TruncatedRowsProps["onResize"] {
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), [delay]);
  return ({ truncate }) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(truncate, delay);
  };
}
