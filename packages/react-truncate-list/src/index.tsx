import React, { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";

export type TruncatorProps = {
  hiddenItemsCount: number;
};

export type TruncatedRowsHandle = {
  /** Refit after a chip or the control changes size without a prop change. */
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

// Flexbox determines the rows. Cache the space after each chip so growing
// the label never requires another pass over the list.
function prepareRows(box: HTMLElement, maxRows: number, gap: number) {
  const items = Array.from(box.children);
  items.pop(); // The last element is the control.
  let shown = Math.min(items.length, 16);
  items.forEach((item, i) => item.toggleAttribute("data-row-overflow", i >= shown));

  function show(count: number) {
    while (shown < count) items[shown++].removeAttribute("data-row-overflow");
    while (shown > count) items[--shown].setAttribute("data-row-overflow", "");
  }

  return (bounds: DOMRect, height: number, rtl: boolean) => {
    if (maxRows === Infinity && height === Infinity) {
      show(items.length);
      return;
    }

    const slots: { space: number; beside: number; below: number }[] = [];
    let row = 0, top = -Infinity, bottom = 0;
    for (let i = 0; i < items.length; i++) {
      if (i === shown) {
        // Reveal just the next batch. A centered box can move as it grows.
        show(Math.min(items.length, i * 2 + 8));
        bounds = box.getBoundingClientRect();
      }
      const r = items[i].getBoundingClientRect();
      const y = r.top - bounds.top;
      if (y !== top) row++;
      top = y;
      bottom = Math.max(bottom, r.bottom - bounds.top);
      if (row > maxRows || bottom > height || r.left < bounds.left || r.right > bounds.right) break;
      slots.push({
        space: (rtl ? r.left - bounds.left : bounds.right - r.right) - gap,
        beside: height - top,
        below: row < maxRows ? height - bottom - gap : -1,
      });
    }

    show(slots.length);
    if (slots.length === items.length) return;
    const minimum = items.length - shown;
    function place(size: DOMRect) {
      if (size.width > bounds.width || size.height > height) return null;
      while (shown && size.width) {
        const slot = slots[shown - 1];
        if ((size.width <= slot.space && size.height <= slot.beside) || size.height <= slot.below) break;
        show(shown - 1);
      }
      return items.length - shown;
    }
    return { minimum, place, restore: () => show(slots.length) };
  };
}

type Label = { node: React.ReactNode; check?: () => void };

export const TruncatedRows = forwardRef<TruncatedRowsHandle, TruncatedRowsProps>(function TruncatedRows(
  { children, maxRows = Infinity, gap = 8, as: Root = "div", className, style, renderTruncator, onResize },
  handle,
) {
  if (typeof renderTruncator !== "function") {
    throw new TypeError("TruncatedRows requires a renderTruncator function.");
  }

  const ref = useRef<HTMLElement | null>(null);
  const refresh = useRef<() => void>(undefined);
  const resize = useRef(onResize);
  useLayoutEffect(() => {
    resize.current = onResize;
  }, [onResize]);
  useImperativeHandle(handle, () => ({ truncate: () => refresh.current?.() }), []);

  // Keep the rendered node until the next count is known. A new renderer
  // never sees the previous list's count, and the control retains focus.
  const [label, setLabel] = useState<Label | null>(null);

  useLayoutEffect(() => {
    const box = ref.current!;
    const control = box.lastElementChild!;
    let scan: ReturnType<typeof prepareRows>;
    let width = -1, height = Infinity, revision = 0, displayed = 0;

    function fit(force: boolean) {
      if (force) scan = prepareRows(box, maxRows, gap);
      const css = getComputedStyle(box);
      const limit = css.maxHeight.endsWith("px") ? parseFloat(css.maxHeight) : Infinity;
      const bounds = box.getBoundingClientRect();
      // Ignore changes to the list's own height as rows are hidden or revealed.
      if (!force && width === bounds.width && height === limit) return;
      width = bounds.width;
      height = limit;
      if (!force && resize.current) return resize.current({ truncate });

      const id = ++revision;
      const layout = scan(bounds, height, css.direction === "rtl");
      if (!layout) {
        displayed = 0;
        return setLabel(null);
      }

      control.removeAttribute("data-row-overflow");
      // Start at the chips-only count so a shrinking label can reclaim space.
      // Bound the retries for renderers that grow by a chip on every check.
      const tryCount = (count: number, remaining: number): void => {
        const check = () => {
          if (id !== revision) return;
          displayed = count;
          const next = layout.place(control.getBoundingClientRect());
          if (next === count) return;
          if (next !== null && remaining > 1) return tryCount(next, remaining - 1);
          layout.restore();
          control.setAttribute("data-row-overflow", "");
          if (count !== layout.minimum) {
            displayed = layout.minimum;
            setLabel({ node: renderTruncator({ hiddenItemsCount: displayed }) });
          }
        };
        if (count === displayed) check();
        else setLabel({ node: renderTruncator({ hiddenItemsCount: count }), check });
      };
      tryCount(layout.minimum, 8);
    }

    const truncate = () => refresh.current?.();
    refresh.current = () => fit(true);
    truncate();

    // A media query can raise max-height without resizing the collapsed box.
    let frame = 0;
    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        fit(false);
      });
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(box);
    window.addEventListener("resize", schedule);
    return () => {
      revision++;
      refresh.current = undefined;
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [Root, maxRows, gap, children, className, style, renderTruncator]);

  useLayoutEffect(() => label?.check?.(), [label]);

  const Control = Root === "ul" ? "li" : "div";
  return (
    <Root
      ref={(box: HTMLElement | null) => { ref.current = box; }}
      className={`truncated-rows ${className ?? ""}`}
      style={{ ...style, gap }}
    >
      {children}
      <Control className="truncated-rows__control">{label?.node}</Control>
    </Root>
  );
});
