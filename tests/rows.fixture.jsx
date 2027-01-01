import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { TruncatedRows } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";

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

export function render(length, label = "count") {
  const names = Array.from({ length }, (_, i) => `Item ${i + 1}`);
  calls.length = 0;
  flushSync(() => root.render(
    <TruncatedRows
      ref={ref}
      maxRows={1}
      gap={0}
      renderTruncator={({ hiddenItemsCount }) => {
        calls.push(hiddenItemsCount);
        const first = names[length - hiddenItemsCount];
        if (label === "silent") return null;
        if (label === "wide") return <span style={{ width: 120 }}>+{hiddenItemsCount} more</span>;
        if (label === "jump" && hiddenItemsCount >= 10) {
          return <span>Show all {hiddenItemsCount} remaining locations</span>;
        }
        if (label === "growing") return <span style={{ width: hiddenItemsCount * 8 }}>+{hiddenItemsCount}</span>;
        return <span tabIndex={0} title={first.toUpperCase()}>+{hiddenItemsCount}</span>;
      }}
    >
      {names.map((name) => <span key={name} className="chip">{name}</span>)}
    </TruncatedRows>,
  ));
  return calls;
}
