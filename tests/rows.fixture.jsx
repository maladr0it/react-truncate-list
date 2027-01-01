import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { TruncatedRows } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";

const root = createRoot(document.querySelector("main"));
export const ref = React.createRef();
export const calls = [];

export function render(length) {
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
        return <span tabIndex={0} title={first.toUpperCase()}>+{hiddenItemsCount}</span>;
      }}
    >
      {names.map((name) => <span key={name} className="chip">{name}</span>)}
    </TruncatedRows>,
  ));
  return calls;
}
