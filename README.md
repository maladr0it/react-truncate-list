# react-truncate-list

Show the items that fit, and a "+N" of your own for the rest.

**[Live demo](https://maladr0it.github.io/react-truncate-list/)** · [Open in StackBlitz](https://stackblitz.com/github/maladr0it/react-truncate-list?file=packages/sandbox/src/App.tsx)

![A Skills card with two rows of chips, the last one reading +4](images/use-case.png)

```bash
npm i react-truncate-list
```

```jsx
import { TruncatedList } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";

<TruncatedList
  maxRows={2}
  renderTruncator={({ hiddenItemsCount }) => <span className="chip">+{hiddenItemsCount}</span>}
>
  {skills.map((skill) => (
    <span key={skill} className="chip">
      {skill}
    </span>
  ))}
</TruncatedList>
```

The list fills the width it gets, wraps its items onto rows and fits itself again before the browser paints a new size. Limit it with `maxRows`, with a CSS height, or both. It works beside other things in a flex row, and in both text directions. About 1 kB gzipped with its CSS, and no dependencies besides React 16.8 or later.

## Props

```ts
type TruncatedListProps = {
  renderTruncator: (state: { hiddenItemsCount: number }) => React.ReactNode;
  maxRows?: number | null;
  expanded?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
};
```

- **`renderTruncator`** returns what goes after the last visible item. It shows only when items are hidden, and alone if no item fits beside it. The hidden items are the last ones: `items.slice(items.length - hiddenItemsCount)`.
- **`maxRows`** is the most rows to show. Without it, or with `null`, there is no row limit.
- **`expanded`** shows every item. The truncator moves to the end and gets a `hiddenItemsCount` of `0`.
- **`className`** and **`style`** go on the `<ul>`. Use them for a height limit, `gap` (`8px` by default), `padding` or `justify-content`.
- **`children`** are the items. Each one is put in an `<li>`.

## Limit by height

A CSS `height` or `max-height` on the list limits it too. With `maxRows` as well, whichever comes first wins. With neither, every item shows, unless one is wider than the list.

```jsx
<div style={{ height: 300 }}>
  <TruncatedList style={{ height: "100%" }} renderTruncator={plus}>
    {chips}
  </TruncatedList>
</div>
```

Use `height` if the space can change size. The list refits when its own size changes, and raising a `max-height` often leaves that size alone until the next render.

## Expand and collapse

```jsx
const [expanded, setExpanded] = useState(false);

<TruncatedList
  maxRows={2}
  expanded={expanded}
  renderTruncator={({ hiddenItemsCount }) => (
    <button onClick={() => setExpanded(!expanded)}>{expanded ? "Show less" : `+${hiddenItemsCount}`}</button>
  )}
>
  {chips}
</TruncatedList>
```

The button keeps keyboard focus. If you limit by height, lift that limit while expanded: `style={{ maxHeight: expanded ? "none" : 64 }}`.

## A menu of the hidden items

```jsx
const [open, setOpen] = useState(false);

<TruncatedList
  maxRows={1}
  renderTruncator={({ hiddenItemsCount }) => (
    <div>
      <button onClick={() => setOpen(!open)}>{hiddenItemsCount} more</button>
      {open && <div style={{ position: "absolute" }}>{chips.slice(chips.length - hiddenItemsCount)}</div>}
    </div>
  )}
>
  {chips}
</TruncatedList>
```

## Good to know

- **Keep state beside the list, as above, not inside the truncator.** The list draws a truncator for every possible count and shows the one that fits. That lets it resize without rendering again, but it suits lists of tens or hundreds of items, not thousands.
- **The width comes from around the list.** A parent that shrinks to its content can't grow back. In a table, use `table-layout: fixed`. If text beside the list in a flex row wraps, give it `flex: none`.
- **Items keep their own width.** Give them `white-space: nowrap`. An item wider than the list, or taller than its height limit, is hidden with all items after it.
- **Vertical lists** work when each item takes a full row: `.list > li { width: 100% }`. If the list is a child of a flex column, give it `min-height: 0` so it can shrink.
- **Server-rendered HTML shows every item until React hydrates it.** If that makes the page jump, cap the height until then: `.tags:not([data-fitted]) { max-height: 28px; overflow: hidden }`. With a height limit, `overflow: hidden` is enough.
- **A "ResizeObserver loop" notice** can appear if your page observes the height of an element around the list. The list doesn't cause one by itself, and the notice is harmless.

Works in Chrome 88 (January 2021), Firefox 78 (June 2020), Safari 14.1 (April 2021) and later.

## Coming from 1.x

- Import `react-truncate-list/dist/styles.css`. Fitting now depends on it.
- Keep your `height` or `max-height`, or replace it with `maxRows`. A row that didn't wrap needs `maxRows={1}`. You can delete your flex styles.
- Items are now 8px apart. Set `gap: 0` if yours had no gap or were spaced with margins.
- Use `expanded` instead of `alwaysShowTruncator`.
- Delete `onResize` and its debounce.

## Contributing

```bash
npm install
npm run dev   # the demo
npm test      # lint, build and browser tests, needs Chrome
```
