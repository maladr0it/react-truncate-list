# react-truncate-list

`TruncatedRows` shows as many wrapping React items as fit with an application-supplied overflow indicator. This page covers the 2.x API. For [1.x](https://github.com/maladr0it/react-truncate-list/tree/1.0.5) projects, start with [Migrating from TruncatedList](#migrating-from-truncatedlist).

## Run and verify

Use Node.js 24 in the repository root. Run `npm ci` on a fresh checkout.

| Task | Command |
| --- | --- |
| Start Vite and open the playground | `npm run playground` |
| Start Vite without opening a browser | `npm run dev` |
| Lint, build and run Playwright against the production build | `npm test` |
| Run just the stress cases after changes | `npm run build && npx playwright test tests/stress.spec.mjs` |
| Inspect package contents without publishing | `npm run pack:check` |

Use the origin Vite prints. Development loads the library source directly. Playwright uses the built package, installs headless Chromium on the first `npm test` and serves the build on port 4179.

- `/` shows two lists with the same **Max width**, **Max height** and **Items** sliders. Drag **Max width** to compare immediate updates with a 300 ms debounce. Set **Max height** to the leftmost position for no height limit. Clear **Max rows** for no row limit. Use **+N more** and **Show less** in the first list to test expansion and keyboard focus.
- `/stress` renders 30 table cells with 100 chips each. **Mixed heights and labels** pairs each layout with its right-to-left mirror. Chips range from 20px to 64px high. Try `/stress?lists=8&items=13` and `/stress?lists=8&items=103` to cross the label changes at 10 and 100 hidden items.
- Choose **Uniform heights** for repeatable 32px rows and a fixed 56px control. Try `/stress?layout=uniform&lists=2&items=1000` for long lists or `/stress?lists=100&items=20` for many observers. The page accepts 1–100 lists and 1–1000 items per list.
- Drag **Lists**, **Items per list**, **Debounce** or **Table width** to update the preview live. Use the arrow keys for single steps. Copy the URL after a drag to reproduce the case, including the width. **Reset** restores the defaults.
- **Run resize test** sweeps from 816px to 96px and back over 121 frames, then stops. The lists stay mounted. The table alternates left-to-right divs and right-to-left lists, using row limits, CSS height limits and both together.
- Set **Debounce** to exercise `onResize` with a separate timer per cell. Try `/stress?lists=8&items=5&debounce=200&width=320`. Zero uses the default scheduling.

Edit the library in `packages/react-truncate-list/src/index.tsx` and `styles.css`. The pages live in `packages/sandbox/src/App.tsx` and `Stress.tsx`. Use `tests/list.spec.mjs` for the playground, `tests/stress.spec.mjs` for tables and `tests/rows.spec.mjs` for custom renderers and refs. The mixed stress tests ask Chromium to wrap each possible prefix with its real label, then compare the longest fit with the visible chips and control.

## Integrate in a React app

```tsx
import { TruncatedRows } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";

export function Cities({ names }: { names: string[] }) {
  return (
    <TruncatedRows
      maxRows={2}
      gap={8}
      renderTruncator={({ hiddenItemsCount }) => <span>+{hiddenItemsCount}</span>}
    >
      {names.map((name) => <span key={name}>{name}</span>)}
    </TruncatedRows>
  );
}
```

### Limits

- `maxRows` is an optional positive integer. A short list uses only the rows it needs.
- Set CSS `max-height` on the component via `className` or `style={{ maxHeight: 72 }}`. Use a length that computes to pixels, such as `px` or `rem`. The limit includes the control. A fixed `height` reserves space and does not set a truncation limit.
- With both limits, the first one reached wins. Without either limit all items are shown.
- `renderTruncator` is required. It receives `{ hiddenItemsCount }` and supplies a React node when items overflow. Keep it on one line.
- Labels like `+9` and `+10 more` can size to their text. Each fit starts with the items alone, then measures the actual control for the resulting hidden count. The renderer may run for more than one count before paint. Keep it pure.
- For the most items to fit, keep the control the same size or let it grow as the count increases. If a larger count produces a smaller control, the list can hide extra items. If the label still needs more room after eight checks, the list hides it and shows the items that fit on their own.
- The control can be the only visible element. If the control itself is too large it is hidden. Render an empty state outside the list when there are no items.

### Expand and collapse

Keep expansion state in the caller. Remove both limits when expanded and append the collapse button as an ordinary child. The playground also demonstrates moving keyboard focus between buttons.

```tsx
const [expanded, setExpanded] = useState(false);

return (
  <TruncatedRows
    maxRows={expanded ? undefined : 2}
    renderTruncator={({ hiddenItemsCount }) => (
      <button type="button" aria-expanded={false} onClick={() => setExpanded(true)}>
        Show {hiddenItemsCount} more
      </button>
    )}
  >
    {chips}
    {expanded && (
      <button type="button" aria-expanded onClick={() => setExpanded(false)}>Show less</button>
    )}
  </TruncatedRows>
);
```

### When the list measures

| Trigger | What happens |
| --- | --- |
| Mount, new `children` or `renderTruncator`, changed `as`, `gap`, `maxRows`, `style` or `className` | The list fits before paint. |
| Container width or detected CSS height limit changes | The list fits on the next frame, or passes control to `onResize`. |
| `ref.current?.truncate()` | The list reads the current items and control immediately, bypassing any debounce. |
| Only an item or control changes internally | Call `truncate()` after the new size takes effect. Only the container is observed. |

Inline renderers work. A new function or children array triggers a fit, even when it gives the same output. For a large table, wrap the component that creates the list in `memo` and pass stable data to it. See `DebouncedCities` in the playground. Changing just `onResize` updates the handler without triggering a fit.

### Schedule resize work

Pass `onResize` to choose when to apply a container resize. Call the supplied `truncate()` to measure the latest items and renderer, even if the list was filtered or the container returned to its previous width during the delay.

For a table, keep one timer per list so resizing one cell cannot cancel another cell's update.

```tsx
const timer = useRef<number | undefined>(undefined);
useEffect(() => () => window.clearTimeout(timer.current), []);

return (
  <TruncatedRows
    maxRows={2}
    onResize={({ truncate }) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(truncate, 150);
    }}
    renderTruncator={({ hiddenItemsCount }) => <span>+{hiddenItemsCount}</span>}
  >
    {chips}
  </TruncatedRows>
);
```

### Remeasure items or a custom control

Chips can differ in width and height. Their sizes and the control's size for a given count should stay stable between fits. If an image loads, a font changes, or a control resizes through its own state, call `truncate()`. A control that was too large to show also needs a fresh fit when it shrinks. For an internal React state change, call it in a layout effect after the change has committed.

```tsx
import { useRef } from "react";
import { TruncatedRows, type TruncatedRowsHandle } from "react-truncate-list";

function Photos({ urls }: { urls: string[] }) {
  const rows = useRef<TruncatedRowsHandle>(null);
  return (
    <TruncatedRows ref={rows} maxRows={1} renderTruncator={({ hiddenItemsCount }) => <span>+{hiddenItemsCount}</span>}>
      {urls.map((url) => (
        <img key={url} src={url} alt="" height={32} onLoad={() => rows.current?.truncate()} />
      ))}
    </TruncatedRows>
  );
}
```

### Layout contract

- Import the CSS once. The component owns horizontal flex wrapping, alignment and `gap` (8px by default). Set available width, padding and borders on a parent. Use nonshrinking items with no outer margins. Direction is inherited.
- Each logical item must render one measurable element with a stable key. Wrap bare text and multi-element fragments. The default root is a div. For a semantic list, use `as="ul"` and supply li children.
- Requires React 16.8+ and `ResizeObserver` in the browser. Server rendering emits all items. Hidden items stay mounted with state and effects intact. Use item IDs as keys so state follows each item when the order changes. Filtering an item out of `children` unmounts it. Reserve the `data-row-overflow` attribute for the library.
- The list checks the computed CSS height limit on container and window resizes. If an ancestor changes that limit without a resize or a new list prop, call `truncate()`.

### Migrating from TruncatedList

Rename the 1.x component to `TruncatedRows` and its props type to `TruncatedRowsProps`. If upgrading from 0.x, switch from the default import to the named export. Keep the stylesheet import and your required `renderTruncator={({ hiddenItemsCount }) => ...}` renderer.

**Choose a limit explicitly.** A 1.x list constrained only by its width needs `maxRows={1}`. Without a limit, every item renders. Match your existing spacing with `gap` and remove outer item margins.

For a one-line list that used the 1.x automatic wrappers, keep the list semantics and move the key onto the new `li`.

```diff
-import { TruncatedList } from "react-truncate-list";
+import { TruncatedRows } from "react-truncate-list";
 import "react-truncate-list/dist/styles.css";

-<TruncatedList className="tags" renderTruncator={renderMore} onResize={debounce}>
-  {tags.map(tag => <Tag key={tag.id} tag={tag} />)}
-</TruncatedList>
+<TruncatedRows as="ul" maxRows={1} gap={0} renderTruncator={renderMore} onResize={debounce}>
+  {tags.map(tag => <li key={tag.id}><Tag tag={tag} /></li>)}
+</TruncatedRows>
```

Drop the old `.tags` flex, overflow and spacing rules. Keep any visual styles you still need. For plain chips that already render a single element, omit `as="ul"` and pass those chips directly. The default root is a `div`.

**Review control behavior.** 1.x created a control for every possible count, including zero. The new renderer runs only for overflow, may receive several positive counts while fitting, and should not perform side effects. Move analytics to the control's event handler. Labels can grow with the count without a reserved width.

**Check narrow containers.** 1.x could count a clipped chip as visible when its control fit on the next row. `TruncatedRows` stops at the first chip that does not fit completely. If the first chip is wider than the container, the control can appear alone with the full count.

| Existing use | Migration |
| --- | --- |
| One or more rows of tags | Pass `maxRows` and `gap`. Remove flex, margin and height calculations from the root. Move padding and borders to a parent. |
| Fixed height or responsive breakpoints | Change `height` to `max-height` or retain your existing pixel or rem cap. If the panel must reserve space, give its parent a height. |
| Text, fragments, automatic li wrappers | Use the adapter below. Count one DOM element per logical item. Replace `.react-truncate-list`, `[hidden]` and alternating-child selectors with your own classes. |
| Expandable avatars or chips | Replace `alwaysShowTruncator` with the [caller-owned toggle](#expand-and-collapse). Keep the collapse button outside the list of data items until expanded. |
| Always-visible action | Place the action beside the list in a flex parent. Give the list `flex: 1` and `min-width: 0`. Handle an empty list in the caller. |
| Popover, tooltip or overflow menu | Use `items.slice(-hiddenItemsCount)` in the renderer for the hidden suffix. Group a separator and its label in one item. Keep pinned or stretching controls outside the measured items. |
| Hide overflow silently | Pass `renderTruncator={() => null}`. |
| Debounced table cells | Keep the [1.x callback shape](#schedule-resize-work). Only external width and CSS height-limit changes go through the callback. Initial measurement and fitting the control stay automatic. |
| Server rendering | All items render before hydration. For a scrollable first paint, set a CSS height limit and `overflow: auto` on an outer container. |

For an action that must follow the last visible item, append it as one extra child and also include it in the overflow renderer. Subtract one from `hiddenItemsCount` because the hidden suffix includes the action. Use separate IDs for the two instances. For simple expansion, use the toggle recipe instead.

If an app relied on automatic wrappers, adapt its shared component once. This example preserves the one-line, zero-gap list pattern and allows callers to override the limits.

```tsx
import { Children } from "react";
import { TruncatedRows, type TruncatedRowsProps } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";

function TagList({ children, ...props }: TruncatedRowsProps) {
  return (
    <TruncatedRows maxRows={1} gap={0} {...props} as="ul">
      {Children.map(children, (item) => item == null ? null : <li>{item}</li>)}
    </TruncatedRows>
  );
}
```

For a **vertical dashboard**, make each card a full-width row. Use `maxRows` for a fixed number of slots, including the overflow control. For a resizable panel with a definite height, use a CSS size container so the limit follows its height. In browsers without container units, pass the measured height in pixels via `style={{ maxHeight: panelHeight }}`.

```css
.panel { container-type: size; height: 16rem; }
.cards { height: 100%; max-height: 100cqh; }
.cards > .card { box-sizing: border-box; width: 100%; }
```

```tsx
<div className="panel">
  <TruncatedRows className="cards" renderTruncator={() => <a href="/jobs">See all</a>}>
    {jobs.map((job) => <article className="card" key={job.id}>{job.title}</article>)}
  </TruncatedRows>
</div>
```

Layouts that reorder items, shrink earlier siblings to fit later ones, or fill multiple columns need a layout change. Keep those screens on 1.x until they can use stable, start-aligned rows. Verify at the narrowest width, at each breakpoint and with all items visible. Include the case where only the indicator fits.

## Release policy

A commit or push to `main` never authorizes an npm release. Leave the version, changelog and tags unchanged during ordinary work.

When the maintainer requests a release, compare the shipped library with the last release tag. Show the maintainer the proposed version and exact entry for `packages/react-truncate-list/CHANGELOG.md` in the existing dated format. Wait for explicit approval before editing release metadata, tagging or publishing.

After approval, set `VERSION` to the agreed version and run `npm version "$VERSION" -w react-truncate-list --no-git-tag-version`. Apply the approved notes. Review the package manifest, root lockfile and changelog together.

Verify with `npm run pack:check` and `npm publish -w react-truncate-list --dry-run`. The publish hook runs `npm test`. Only run `npm publish -w react-truncate-list` with explicit authorization to publish.
