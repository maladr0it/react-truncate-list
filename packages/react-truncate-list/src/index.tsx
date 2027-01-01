import React, { forwardRef, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";

export type TruncatorProps = {
  hiddenItemsCount: number;
};

export type TruncatedRowsHandle = {
  truncate: () => void;
};

export type TruncatedRowsProps = {
  children?: React.ReactNode;
  maxRows?: number;
  gap?: number;
  as?: "div" | "ul";
  className?: string;
  style?: React.CSSProperties;
  renderTruncator: (props: TruncatorProps) => React.ReactNode;
  /** When supplied, call truncate() to apply the latest size, e.g. after a debounce. */
  onResize?: (event: TruncatedRowsHandle) => void;
};

type Measure = (source: "truncate" | "resize" | "count") => void;
type Overflow = { count: number; render: TruncatedRowsProps["renderTruncator"] };

// Flexbox determines the rows. Only reveal more items when the scan reaches
// the hidden suffix, so resizing a long list usually lays out a short prefix.
function prepareRows(box: HTMLElement, maxRows: number, gap: number) {
  const items = Array.from(box.children);
  const control = items.pop()!;
  let shown = Math.min(16, items.length);
  items.forEach((item, i) => item.toggleAttribute("data-row-overflow", i >= shown));

  function show(count: number) {
    while (shown < count) items[shown++].removeAttribute("data-row-overflow");
    while (shown > count) items[--shown].setAttribute("data-row-overflow", "");
  }

  return (bounds: DOMRect, size: DOMRect, maxHeight: number, rtl: boolean) => {
    if (maxRows === Infinity && maxHeight === Infinity) {
      show(items.length);
      control.removeAttribute("data-row-overflow");
      return 0;
    }

    const tooLarge = size.width > bounds.width || size.height > maxHeight;
    let row = 0,
      top = -Infinity,
      bottom = 0,
      keep = 0,
      batch = 8;
    for (let i = 0; i < items.length; i++) {
      if (i === shown) {
        show(Math.min(items.length, i + batch));
        batch *= 2;
        // Revealing a batch can move the whole list in a centered parent.
        bounds = box.getBoundingClientRect();
      }
      const r = items[i].getBoundingClientRect();
      const y = r.top - bounds.top;
      if (y !== top) {
        top = y;
        row++;
      }
      bottom = Math.max(bottom, r.bottom - bounds.top);
      if (row > maxRows || bottom > maxHeight || r.left < bounds.left || r.right > bounds.right) {
        show(keep);
        control.toggleAttribute("data-row-overflow", tooLarge);
        return items.length - keep;
      }

      // The control can sit beside this item or start the next row.
      const space = rtl ? r.left - bounds.left : bounds.right - r.right;
      const beside = space >= gap + size.width && y + size.height <= maxHeight;
      const below = row < maxRows && bottom + gap + size.height <= maxHeight;
      if (!size.width || tooLarge || beside || below) keep = i + 1;
    }
    control.removeAttribute("data-row-overflow");
    return 0;
  };
}

export const TruncatedRows = forwardRef<TruncatedRowsHandle, TruncatedRowsProps>(function TruncatedRows(
  { children, maxRows = Infinity, gap = 8, as: Root = "div", className, style, renderTruncator, onResize },
  handle,
) {
  if (typeof renderTruncator !== "function") {
    throw new TypeError("TruncatedRows requires a renderTruncator function.");
  }

  const ref = useRef<HTMLElement | null>(null);
  const attach = useCallback((node: HTMLElement | null) => {
    ref.current = node;
  }, []);
  // Update the count and its renderer together after measuring. This keeps the
  // control mounted without ever giving a new renderer the old list's count.
  const [overflow, setOverflow] = useState<Overflow | null>(null);
  const indicator = useMemo(() => overflow?.render({ hiddenItemsCount: overflow.count }), [overflow]);
  const refresh = useRef<Measure>(undefined);
  const truncate = useCallback(() => refresh.current?.("truncate"), []);
  useImperativeHandle(handle, () => ({ truncate }), [truncate]);

  useLayoutEffect(() => {
    const box = ref.current!;
    const control = box.lastElementChild!;
    const fit = prepareRows(box, maxRows, gap);
    let width = -1,
      heightLimit = Infinity;
    let previous: DOMRect | undefined;

    const measure: Measure = (source) => {
      const css = getComputedStyle(box);
      const maxHeight = css.maxHeight.endsWith("px") ? parseFloat(css.maxHeight) : Infinity;
      const bounds = box.getBoundingClientRect();
      const resized = bounds.width !== width || maxHeight !== heightLimit;
      // Track observed sizes even while a caller is delaying the next fit.
      width = bounds.width;
      heightLimit = maxHeight;
      if (source === "resize" && resized && onResize) {
        onResize({ truncate });
        return;
      }
      const size = control.getBoundingClientRect();
      const last = previous;
      previous = size;
      // An explicit truncate() must pick up item changes at the same size.
      if (source !== "truncate" && last && !resized) {
        if (!size.width || (size.width === last.width && size.height === last.height)) return;
        // A shorter label at the next count must not oscillate between two cutoffs.
        if (source === "count" && size.width <= last.width && size.height <= last.height) return;
      }
      const count = fit(bounds, size, maxHeight, css.direction === "rtl");
      setOverflow((prev) => {
        if (!count) return null;
        if (prev?.render === renderTruncator && prev.count === count) return prev;
        return { render: renderTruncator, count };
      });
    };

    refresh.current = measure;
    truncate();
    // Changing the visible prefix can resize the observed box. Write outside
    // ResizeObserver delivery to avoid a feedback loop in wrapping table cells.
    let frame = 0;
    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure("resize");
      });
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(box);
    observer.observe(control);
    // A media query can raise max-height without resizing the collapsed box.
    window.addEventListener("resize", schedule);
    return () => {
      refresh.current = undefined;
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [Root, maxRows, gap, children, className, style, renderTruncator, onResize, truncate]);

  // The first overflow mounts the real control. Account for its size before paint.
  useLayoutEffect(() => {
    refresh.current?.("count");
  }, [overflow]);

  const Control = Root === "ul" ? "li" : "div";
  return (
    <Root ref={attach} className={`truncated-rows ${className ?? ""}`} style={{ ...style, gap }}>
      {children}
      <Control className="truncated-rows__control">{indicator}</Control>
    </Root>
  );
});
