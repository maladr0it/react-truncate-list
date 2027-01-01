import React, { useCallback, useLayoutEffect, useRef, useState } from "react";

export type TruncatorProps = {
  hiddenItemsCount: number;
  expanded: boolean;
  toggle: () => void;
};

export type TruncatedRowsProps = {
  children?: React.ReactNode;
  rows?: number;
  gap?: number;
  as?: "div" | "ul";
  className?: string;
  style?: React.CSSProperties;
  renderTruncator?: (props: TruncatorProps) => React.ReactNode;
};

function defaultTruncator({ hiddenItemsCount, expanded, toggle }: TruncatorProps) {
  return (
    <button
      type="button"
      dir="ltr"
      aria-expanded={expanded}
      aria-label={expanded ? "Show less" : `Show ${hiddenItemsCount} more`}
      onClick={toggle}
    >
      {expanded ? "Show less" : `+${hiddenItemsCount}`}
    </button>
  );
}

// Flexbox determines the rows. Only reveal more chips when the scan reaches
// the hidden suffix. A short list usually needs one batch.
function prepareRows(box: HTMLElement, rows: number, gap: number, expanded: boolean) {
  const items = Array.from(box.children);
  const control = items.pop()!;
  let shown = expanded ? items.length : Math.min(16, items.length);
  items.forEach((item, i) => item.toggleAttribute("data-row-overflow", i >= shown));

  function show(count: number) {
    while (shown < count) items[shown++].removeAttribute("data-row-overflow");
    while (shown > count) items[--shown].setAttribute("data-row-overflow", "");
  }

  return (bounds: DOMRect, controlWidth: number) => {
    const rtl = getComputedStyle(box).direction === "rtl";
    let row = 0,
      top = -Infinity,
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
      if (row > rows || r.left < bounds.left || r.right > bounds.right) {
        if (!expanded) show(keep);
        control.toggleAttribute("data-row-overflow", !expanded && controlWidth > bounds.width);
        return items.length - keep;
      }
      const space = rtl ? r.left - bounds.left : bounds.right - r.right;
      if (row < rows || !controlWidth || space >= gap + controlWidth) keep = i + 1;
    }
    control.removeAttribute("data-row-overflow");
    return 0;
  };
}

export function TruncatedRows({
  children,
  rows = 1,
  gap = 8,
  as: Root = "div",
  className,
  style,
  renderTruncator = defaultTruncator,
}: TruncatedRowsProps) {
  const ref = useRef<HTMLElement | null>(null);
  const attach = useCallback((node: HTMLElement | null) => {
    ref.current = node;
  }, []);
  const [hidden, setHidden] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const toggle = useCallback(() => setExpanded((value) => !value), []);
  const refresh = useRef<() => void>(undefined);

  useLayoutEffect(() => {
    const box = ref.current!;
    const control = box.lastElementChild!;
    const fit = prepareRows(box, rows, gap, expanded);
    let width = -1,
      controlWidth = 0;
    function measure(countChanged = false) {
      const bounds = box.getBoundingClientRect();
      const needed = control.getBoundingClientRect().width;
      const delta = needed - controlWidth;
      controlWidth = needed;
      // A shorter label at the next count must not oscillate between two
      // cutoffs. Independent resizes of the control can grow or shrink it.
      if (bounds.width === width && (!needed || !delta || (countChanged && delta < 0))) return;
      width = bounds.width;
      const count = fit(bounds, controlWidth);
      setHidden(count);
      if (!count) setExpanded(false);
    }
    refresh.current = () => measure(true);
    measure();
    const observer = new ResizeObserver(() => measure());
    observer.observe(box);
    observer.observe(control);
    return () => observer.disconnect();
  }, [Root, rows, gap, children, expanded, className, style, renderTruncator]);

  // The first overflow mounts the real control. Account for its width before paint.
  useLayoutEffect(() => {
    refresh.current?.();
  }, [hidden]);

  const Control = Root === "ul" ? "li" : "div";
  return (
    <Root ref={attach} className={`truncated-rows ${className ?? ""}`} style={{ ...style, gap }}>
      {children}
      <Control className="truncated-rows__control">
        {hidden > 0 && renderTruncator({ hiddenItemsCount: expanded ? 0 : hidden, expanded, toggle })}
      </Control>
    </Root>
  );
}
