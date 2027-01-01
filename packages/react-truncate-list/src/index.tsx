import * as React from "react";

export type TruncatedListProps = {
  renderTruncator: (state: { hiddenItemsCount: number }) => React.ReactNode;
  maxRows?: number | null;
  expanded?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
};

// useLayoutEffect warns during server rendering before React 19.
const useBrowserLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

const getSize = (element: HTMLElement) => {
  const { width, height } = element.getBoundingClientRect();
  return `${width} ${height}`;
};

// How tall the inside of the list is, without padding and border, in screen pixels.
const getInnerHeight = (list: HTMLElement) => {
  const style = getComputedStyle(list);
  const edges = [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth];
  const { height } = list.getBoundingClientRect();
  // Differs from 1 under a CSS transform.
  const scale = list.offsetHeight ? height / list.offsetHeight : 1;
  return height - edges.reduce((sum, edge) => sum + parseFloat(edge), 0) * scale;
};

// How many of the nodes, from the start, fit in the rows and in the height.
// Nodes are as tall as the row they are in and start at the top, so a new top means a new row.
const countFitting = (nodes: HTMLElement[], maxRows: number, rowWidth: number, maxHeight: number) => {
  let rows = 0;
  let top: number | undefined;
  const start = nodes[0].getBoundingClientRect().top;
  for (let i = 0; i < nodes.length; i++) {
    const rect = nodes[i].getBoundingClientRect();
    if (rect.top !== top) {
      top = rect.top;
      rows++;
    }
    // Half a pixel too wide or too tall doesn't show.
    if (rows > maxRows || rect.width > rowWidth + 0.5 || rect.bottom - start > maxHeight + 0.5) {
      return i;
    }
  }
  return nodes.length;
};

// Hides the items that don't fit and shows the truncator for that many hidden items.
const fit = (list: HTMLElement, maxRows: number, expanded: boolean) => {
  const nodes = Array.from(list.children) as HTMLElement[];
  const items = nodes.slice(0, nodes.length / 2);
  // truncators[i] goes after the first i items.
  const truncators = nodes.slice(items.length);

  const show = (count: number, truncator?: HTMLElement) => {
    items.forEach((item, i) => (item.hidden = i >= count));
    truncators.forEach((node) => (node.hidden = node !== truncator));
  };

  list.dataset.fitted = "";
  if (items.length === 0) {
    return;
  }

  // The current truncator stays, so it keeps focus when it was just pressed.
  const current = truncators.find((node) => !node.hidden) ?? truncators[0];
  show(items.length, current);
  if (expanded) {
    return;
  }

  //
  // Count how many items fit. The truncator goes below them, as wide as a row,
  // to measure how wide a row is without the list's padding and border.
  // With everything shown, the list is as tall as its CSS allows.
  //
  current.style.width = "100%";
  const rowWidth = current.getBoundingClientRect().width;
  const maxHeight = getInnerHeight(list);
  const count = countFitting(items, maxRows, rowWidth, maxHeight);
  current.style.width = "";

  if (count === items.length) {
    show(count);
    return;
  }

  //
  // Drop items from the end until the truncator fits after them. If it never does, it is alone.
  //
  for (let i = count; i >= 0; i--) {
    show(i, truncators[i]);
    if (countFitting([...items.slice(0, i), truncators[i]], maxRows, rowWidth, maxHeight) > i) {
      return;
    }
  }
};

export const TruncatedList = ({
  renderTruncator,
  maxRows,
  expanded = false,
  className,
  style,
  children,
}: TruncatedListProps) => {
  const listRef = React.useRef<HTMLUListElement>(null);
  const refitRef = React.useRef(() => {});

  // Fit after every render, before the browser paints.
  useBrowserLayoutEffect(() => {
    refitRef.current = () => fit(listRef.current!, maxRows ?? Infinity, expanded);
    refitRef.current();
  });

  // Fit when the list changes size, also before the browser paints.
  useBrowserLayoutEffect(() => {
    const list = listRef.current!;
    let size = getSize(list);
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (getSize(list) === size) {
        return;
      }
      refitRef.current();
      size = getSize(list);
      // Fitting can change the list's height. The browser reports a "ResizeObserver loop"
      // if that is observed in the same frame, so stop observing until the next one.
      observer.unobserve(list);
      frame = requestAnimationFrame(() => observer.observe(list));
    });
    observer.observe(list);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const items = React.Children.toArray(children) as React.ReactElement[];

  return (
    <ul ref={listRef} className={className ? `react-truncate-list ${className}` : "react-truncate-list"} style={style}>
      {items.map((item, i) => (
        <li key={item.key ?? i}>{item}</li>
      ))}
      {items.map((_, i) => (
        <li key={`truncator-${i}`} hidden>
          {renderTruncator({ hiddenItemsCount: expanded ? 0 : items.length - i })}
        </li>
      ))}
    </ul>
  );
};
