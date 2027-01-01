# react-truncate-list

`TruncatedRows` shows the longest prefix of wrapping React items that fits with an application-supplied overflow indicator. The API below is on `main`. The published 1.x package uses `TruncatedList`.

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

- `/` has numeric inputs for width, item count, row limit and height limit. Clear either limit to disable it. The example owns expansion and keyboard focus.
- `/stress` renders 30 table cells with 100 chips each. Open `/stress?lists=2&items=1000` for long lists or `/stress?lists=100&items=20` for many observers. The page accepts 1–100 lists and 1–1000 items per list.
- Change **Table width** for a repeatable case. **Run resize test** sweeps from 816px to 96px and back over 121 frames, then stops. The lists stay mounted. The table alternates left-to-right divs and right-to-left lists, using row limits, CSS height limits and both together.
- Set **Debounce (ms)** and select **Load** to exercise `onResize` with a separate timer per cell. Try `/stress?lists=8&items=5&debounce=200`. Zero uses the default scheduling.

Edit the library in `packages/react-truncate-list/src/index.tsx` and `styles.css`. The pages live in `packages/sandbox/src/App.tsx` and `Stress.tsx`. Use real browser layout in `tests/list.spec.mjs` and `tests/stress.spec.mjs`. Check visible items, the hidden count, control placement and browser errors after resizing.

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
- `renderTruncator` is required. It receives `{ hiddenItemsCount }` and supplies a React node when items overflow. Keep it on one line. A label that shrinks as the count increases can leave space unused.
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

### Schedule resize work

By default the list handles resizes on the next animation frame. Pass `onResize` to choose when to remeasure after the available width or CSS height limit changes. Call the supplied `truncate()` to apply the latest size. Initial layout and changes to children or layout props still measure immediately.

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

### Layout contract

- Import the CSS once. The component owns horizontal flex wrapping, alignment and `gap` (8px by default). Set available width, padding and borders on a parent. Use nonshrinking items with no outer margins. Direction is inherited.
- Each logical item must render one measurable element with a stable key. Wrap bare text and multi-element fragments. The default root is a div. For a semantic list, use `as="ul"` and supply li children.
- Requires React 16.8+ and `ResizeObserver` in the browser. Server rendering emits all items. Hidden items stay mounted with state and effects intact. Reserve the `data-row-overflow` attribute for the library.
- Changes to children or layout props trigger measurement. A single observer watches the container and control. If item content changes internally without a resize, re-render the parent with updated children.

### Migrating from TruncatedList

Use the named `TruncatedRows` export and `TruncatedRowsProps` type. Keep your count renderer and the CSS import. Replace height calculations with `maxRows` or keep a CSS `max-height`. Pass spacing via `gap`. Remove selectors targeting automatic li wrappers and the old `.react-truncate-list` class. Only the control has a library-supplied wrapper.

Use the expansion recipe in place of `alwaysShowTruncator`. Existing `onResize={({ truncate }) => ...}` handlers can keep their scheduling logic. Arbitrary layouts are no longer supported.

## Release policy

A commit or push to `main` never authorizes an npm release. Leave the version, changelog and tags unchanged during ordinary work.

When the maintainer requests a release, compare the shipped library with the last release tag. Show the maintainer the proposed version and exact entry for `packages/react-truncate-list/CHANGELOG.md` in the existing dated format. Wait for explicit approval before editing release metadata, tagging or publishing.

After approval, set `VERSION` to the agreed version and run `npm version "$VERSION" -w react-truncate-list --no-git-tag-version`. Apply the approved notes. Review the package manifest, root lockfile and changelog together.

Verify with `npm run pack:check` and `npm publish -w react-truncate-list --dry-run`. The publish hook runs `npm test`. Only run `npm publish -w react-truncate-list` with explicit authorization to publish.
