// The page the tests drive. Open it with ?case=nasty&width=400&dir=rtl&filter=a to look at a case,
// or ?case=height&maxRows=3&maxHeight=48.
import { createElement, type ComponentType } from "react";
import { flushSync } from "react-dom";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { TruncatedList } from "react-truncate-list";
import Height from "./cases/height";
import Nasty from "./cases/nasty";
import Normal from "./cases/normal";
import Simple from "./cases/simple";

// A list between a label and a button, with no CSS of its own.
const FlexRow = ({ width, hidden }: { width: number; hidden?: boolean }) => (
  <div style={{ display: hidden ? "none" : "flex", width, whiteSpace: "nowrap" }}>
    To:
    <TruncatedList maxRows={1} renderTruncator={({ hiddenItemsCount }) => <b data-case-more>+{hiddenItemsCount}</b>}>
      {["Ada", "Grace", "Alan", "Katherine", "Linus", "Margaret"].map((name) => (
        <span key={name} data-case-item>
          {name}
        </span>
      ))}
    </TruncatedList>
    <button>Reply all</button>
  </div>
);

const cases: Record<string, ComponentType<any>> = {
  height: Height,
  simple: Simple,
  normal: Normal,
  nasty: Nasty,
  flexRow: FlexRow,
};
const container = document.getElementById("root")!;
let root: Root | undefined;

const isVisible = (element: Element) => element.getClientRects().length > 0;
const find = (parent: ParentNode, selector: string) => [...parent.querySelectorAll<HTMLElement>(selector)];

// The most items that fit, found by laying out copies in a plain wrapping box.
const mostThatFit = (list: HTMLElement, maxRows: number) => {
  const items = find(list, "[data-case-item]");
  const truncators = find(list, "[data-case-more]");
  const box = document.createElement("div");
  const { width, gap } = getComputedStyle(list);
  box.style.cssText = `position: absolute; display: flex; flex-wrap: wrap; align-items: start; width: ${width}; gap: ${gap}`;
  list.parentElement!.append(box);
  const fits = (nodes: HTMLElement[]) => {
    box.replaceChildren(...nodes.map((node) => node.cloneNode(true)));
    const copies = find(box, ":scope > *");
    copies.forEach((copy) => (copy.style.flex = "none"));
    return (
      new Set(copies.map((copy) => copy.offsetTop)).size <= maxRows &&
      copies.every((copy) => copy.getBoundingClientRect().width <= parseFloat(width) + 0.5)
    );
  };
  let most = 0;
  for (let count = 1; count <= items.length && fits(items.slice(0, count)); count++) {
    if (count === items.length || fits([...items.slice(0, count), truncators[count]])) most = count;
  }
  box.remove();
  return most;
};

const page = {
  render(name: string, props: object) {
    root ??= createRoot(container);
    flushSync(() => root!.render(createElement(cases[name], props)));
  },
  unmount() {
    root?.unmount();
    root = undefined;
    container.innerHTML = "";
  },
  // Sets the width from outside React and describes the lists that are wrong once that same frame is painted.
  resize: (selector: string, width: number, maxRows = 1) =>
    new Promise<string[]>((resolve) =>
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(selector)!.style.width = `${width}px`;
        setTimeout(() => resolve(page.wrongLists(maxRows)));
      }),
    ),
  read: () =>
    find(document, ".react-truncate-list").map((list) => ({
      items: find(list, "[data-case-item]").filter(isVisible).length,
      more: find(list, "[data-case-more]")
        .filter(isVisible)
        .map((node) => node.textContent)
        .join(),
    })),
  // Describes every list that doesn't show exactly what it should.
  wrongLists: (maxRows: number): string[] =>
    find(document, ".react-truncate-list").flatMap((list, i) => {
      const total = find(list, "[data-case-item]").length;
      const { items, more } = page.read()[i];
      const most = mostThatFit(list, maxRows);
      const count = more === "" ? 0 : parseInt(more);
      return items === most && count === total - most
        ? []
        : [`list ${i}: ${items} of ${total} and "${more}", not ${most}`];
    }),
  renderOnServer(name: string, props: object) {
    page.unmount();
    container.innerHTML = renderToString(createElement(cases[name], props));
  },
  hydrate(name: string, props: object) {
    flushSync(() => (root = hydrateRoot(container, createElement(cases[name], props))));
  },
};

Object.assign(window, { page });

const {
  case: name,
  width = 400,
  maxRows,
  maxHeight,
  ...props
} = Object.fromEntries(new URLSearchParams(location.search));
if (name) {
  const limits = { maxRows: maxRows && Number(maxRows), style: maxHeight ? { maxHeight: Number(maxHeight) } : {} };
  page.render(name, { width: Number(width), ...limits, ...props });
}
