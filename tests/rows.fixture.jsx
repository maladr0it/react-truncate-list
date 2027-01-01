import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { TruncatedRows } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";
import { useDebouncedResize } from "../packages/sandbox/src/useDebouncedResize";

const root = createRoot(document.querySelector("main"));
export const ref = React.createRef();
export const calls = [];
export const resizes = [];
const chips = Array.from({ length: 11 }, (_, i) => <span key={i} className="chip">{i}</span>);
const renderCount = ({ hiddenItemsCount }) => <span>+{hiddenItemsCount}</span>;

// Keep children and renderer identity independent of the resize handler.
export function renderStable(handler, children = chips, renderer = renderCount) {
  flushSync(() => root.render(
    <TruncatedRows
      ref={ref}
      maxRows={1}
      gap={0}
      renderTruncator={renderer}
      onResize={({ truncate }) => resizes.push({ handler, truncate })}
    >
      {children}
    </TruncatedRows>,
  ));
}

export function changeRenderer() {
  renderStable("compact", chips, ({ hiddenItemsCount }) => <span style={{ width: 10 }}>+{hiddenItemsCount}</span>);
}

export function changeChildren() {
  renderStable("filtered", chips.slice(0, 4));
}

function Counter({ name }) {
  const [count, setCount] = React.useState(0);
  return <button className="chip" onClick={() => setCount(count + 1)}>{name} {count}</button>;
}

export function renderCounters(names) {
  renderStable("counters", names.map((name) => <Counter key={name} name={name} />));
}

const ChipWidth = React.createContext(100);

function ResizingChip() {
  const width = React.useContext(ChipWidth);
  React.useLayoutEffect(() => ref.current?.truncate(), [width]);
  return <span className="chip" style={{ width }}>Resizable</span>;
}

const stableItems = [<ResizingChip key="resizable" />, ...chips];

export function renderChipWidth(width) {
  flushSync(() => root.render(
    <ChipWidth.Provider value={width}>
      <TruncatedRows ref={ref} maxRows={1} gap={0} renderTruncator={renderCount}>
        {stableItems}
      </TruncatedRows>
    </ChipWidth.Provider>,
  ));
}

export function render(length, label = "count", maxRows = 1) {
  const names = Array.from({ length }, (_, i) => `Item ${i + 1}`);
  calls.length = 0;
  flushSync(() => root.render(
    <TruncatedRows
      ref={ref}
      maxRows={maxRows}
      gap={0}
      renderTruncator={({ hiddenItemsCount }) => {
        calls.push(hiddenItemsCount);
        const first = names[length - hiddenItemsCount];
        if (label === "silent") return null;
        if (label === "actions") {
          if (hiddenItemsCount === length) return <button>+</button>;
          return (
            <>
              <button>+</button>
              <button>…</button>
              <input aria-label={`Find in ${hiddenItemsCount}`} />
            </>
          );
        }
        if (label === "wide") return <span style={{ width: 120 }}>+{hiddenItemsCount} more</span>;
        if (label === "jump" && hiddenItemsCount >= 10) {
          return <span>Show all {hiddenItemsCount} remaining locations</span>;
        }
        if (label === "growing") return <span style={{ width: hiddenItemsCount * 8 }}>+{hiddenItemsCount}</span>;
        if (label === "shrinking") {
          return <span style={{ width: hiddenItemsCount < 13 ? 200 : 32 }}>+{hiddenItemsCount}</span>;
        }
        return <span tabIndex={0} title={first.toUpperCase()}>+{hiddenItemsCount}</span>;
      }}
    >
      {names.map((name) => <span key={name} className="chip">{name}</span>)}
    </TruncatedRows>,
  ));
  return calls;
}

// Identical cells isolate ResizeObserver delivery, independent timers and long lists.
function Cell({ index, items, delay }) {
  const onResize = useDebouncedResize(delay);
  const rtl = index % 2 === 1;
  const Tag = rtl ? "li" : "span";
  return (
    <td dir={rtl ? "rtl" : "ltr"} style={{ padding: 0 }}>
      <TruncatedRows
        as={rtl ? "ul" : "div"}
        maxRows={[1, 2, undefined, 3][Math.floor(index / 2) % 4]}
        style={{ maxHeight: index % 8 >= 4 ? 72 : undefined }}
        onResize={delay ? onResize : undefined}
        renderTruncator={({ hiddenItemsCount }) => (
          <span className="count" style={{ width: 56, height: 32 }}>+{hiddenItemsCount}</span>
        )}
      >
        {Array.from({ length: items }, (_, i) => (
          <Tag key={i} className="chip" style={{ width: 48 + (i % 3) * 16, height: 32 }}>{i + 1}</Tag>
        ))}
      </TruncatedRows>
    </td>
  );
}

export function renderTable({ lists = 8, items = 6, delay = 0 }) {
  flushSync(() => root.render(
    <table style={{ width: 420, tableLayout: "fixed", borderCollapse: "collapse" }}>
      <tbody>
        {Array.from({ length: lists }, (_, i) => (
          <tr key={i}><Cell index={i} items={items} delay={delay} /></tr>
        ))}
      </tbody>
    </table>,
  ));
}
