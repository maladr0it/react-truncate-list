import React, { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from "react";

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

const focusable = "button, a[href], input:not([type=hidden]), select, textarea, [tabindex], [contenteditable]";

// Let flexbox lay out the items alone, then try the real control at the
// first overflow. Only remove another item if that control doesn't fit.
function truncateRows(box: HTMLElement, maxRows: number) {
  box.removeAttribute("data-rows-resizing");
  box.style.removeProperty("--truncated-rows-height");
  const items = Array.from(box.children);
  const control = items.pop() as HTMLElement;
  const previous = control.querySelector(":scope > :not([hidden])");
  const active = box.ownerDocument.activeElement;
  const focusIndex = active && previous?.contains(active)
    ? Array.from(previous.querySelectorAll(focusable)).indexOf(active)
    : -1;
  const cap = getComputedStyle(box).maxHeight;
  const maxHeight = cap === "none" ? Infinity : parseFloat(cap);
  control.hidden = true;
  previous?.setAttribute("hidden", "");
  if (maxRows === Infinity && maxHeight === Infinity) {
    for (const item of items) item.removeAttribute("data-row-overflow");
    return;
  }

  let row = 0, top = -1, lastRowTop = Infinity;
  function fits(rect: DOMRect, parent: DOMRect) {
    return rect.left >= parent.left && rect.right <= parent.right &&
      rect.bottom - parent.top <= maxHeight && rect.top - parent.top <= lastRowTop;
  }

  // Reveal a few more chips at a time so big resizes don't force a layout per chip.
  let batch = 8;
  let bounds = box.getBoundingClientRect();
  const limit = items.findIndex((item, i) => {
    if (item.hasAttribute("data-row-overflow")) {
      for (const next of items.slice(i, i + batch)) next.removeAttribute("data-row-overflow");
      batch *= 2;
      bounds = box.getBoundingClientRect();
    }
    const rect = item.getBoundingClientRect();
    if (rect.top - bounds.top !== top) {
      top = rect.top - bounds.top;
      if (++row === maxRows) lastRowTop = top;
    }
    return !fits(rect, bounds);
  });
  if (limit === -1) return;

  for (let i = limit; i < items.length; i++) items[i].toggleAttribute("data-row-overflow", true);
  control.hidden = false;
  for (let i = limit; i >= 0; i--) {
    const candidate = control.children[i] as HTMLElement;
    if (!candidate.hasChildNodes()) {
      control.hidden = true;
      return;
    }
    candidate.hidden = false;
    if (fits(control.getBoundingClientRect(), box.getBoundingClientRect())) {
      if (focusIndex >= 0) {
        const actions = candidate.querySelectorAll<HTMLElement>(focusable);
        (actions[focusIndex] ?? actions[0])?.focus({ preventScroll: true });
      }
      return;
    }
    candidate.hidden = true;
    if (i) items[i - 1].setAttribute("data-row-overflow", "");
  }

  // Even the control alone is too large. Keep the items that fit without it.
  control.hidden = true;
  for (let i = 0; i < limit; i++) items[i].removeAttribute("data-row-overflow");
}

export const TruncatedRows = forwardRef<TruncatedRowsHandle, TruncatedRowsProps>(function TruncatedRows(
  { children, maxRows = Infinity, gap = 8, as: Root = "div", className, style, renderTruncator, onResize },
  handle,
) {
  if (typeof renderTruncator !== "function") {
    throw new TypeError("TruncatedRows requires a renderTruncator function.");
  }

  const ref = useRef<HTMLElement | null>(null);
  const setBox = React.useCallback((box: HTMLElement | null) => { ref.current = box; }, []);
  const resize = useRef(onResize);
  const rows = useRef(maxRows);
  useLayoutEffect(() => {
    resize.current = onResize;
    rows.current = maxRows;
  }, [onResize, maxRows]);

  const truncate = React.useCallback(() => {
    if (ref.current) truncateRows(ref.current, rows.current);
  }, []);
  useImperativeHandle(handle, () => ({ truncate }), [truncate]);

  useLayoutEffect(() => {
    const box = ref.current!;
    truncate();
    let { width, height } = box.getBoundingClientRect();
    let maxHeight = getComputedStyle(box).maxHeight;
    let frame = 0;

    function measure() {
      const next = box.getBoundingClientRect();
      const cap = getComputedStyle(box).maxHeight;
      if (width === next.width && maxHeight === cap) {
        height = next.height;
        return;
      }
      width = next.width;
      maxHeight = cap;
      // Fit before paint, but ignore the height change caused by the fit.
      observer.unobserve(box);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => observer.observe(box));
      if (resize.current) {
        // Without a fixed height, the old chips can wrap onto extra rows while we wait.
        box.style.setProperty("--truncated-rows-height", `${height}px`);
        box.setAttribute("data-rows-resizing", "");
        resize.current({ truncate });
      } else truncate();
    }

    const observer = new ResizeObserver(measure);
    observer.observe(box);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(frame);
    };
  }, [Root, children, maxRows, gap, className, style, renderTruncator, truncate]);

  const Control = Root === "ul" ? "li" : "div";
  const items = React.Children.toArray(children);
  return (
    <Root
      ref={setBox}
      className={`truncated-rows ${className ?? ""}`}
      style={{ ...style, gap }}
    >
      {items}
      <Control className="truncated-rows__control" hidden>
        {items.map((_, i) => (
          <div key={i} hidden>{renderTruncator({ hiddenItemsCount: items.length - i })}</div>
        ))}
      </Control>
    </Root>
  );
});
