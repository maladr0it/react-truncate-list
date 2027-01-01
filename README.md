# react-truncate-list

`TruncatedRows` limits wrapping React children to a maximum number of rows. One button shows the hidden count, expands the list and collapses it again. You can replace the whole button.

## Run the local demo

Use Node.js 24 in the [repository](https://github.com/maladr0it/react-truncate-list) root. Run `npm ci` on a fresh checkout.

```sh
npm run playground
```

This opens the playground in a browser. To control the browser yourself, run `npm run dev` and open the URL Vite prints. Change the width, row limit and item count. Try the custom button, right-to-left layout and list markup.

## Integrate in a React app

This is the API on `main`. The published 1.x package uses the previous `TruncatedList` API. Use the workspace build to try this change before release.

```tsx
import { TruncatedRows } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";

export function Cities({ names }: { names: string[] }) {
  return (
    <TruncatedRows rows={2} gap={8}>
      {names.map(name => <span key={name}>{name}</span>)}
    </TruncatedRows>
  );
}
```

### Custom controls

Pass `renderTruncator` to supply your own React content. The library measures the control and owns the expanded state. The same control stays mounted across expansion and collapse while the list needs truncation.

```tsx
<TruncatedRows
  rows={2}
  renderTruncator={({ hiddenItemsCount, expanded, toggle }) => (
    <button type="button" aria-expanded={expanded} onClick={toggle}>
      {expanded ? "Show less" : `Show ${hiddenItemsCount} more`}
    </button>
  )}
>
  {chips}
</TruncatedRows>
```

- The default button reads `+N` when collapsed and `Show less` when expanded. A custom renderer can also return a noninteractive label. It receives zero hidden items while expanded. The control disappears if all items fit without it.
- Keep the control on one line. A stable width or a label that grows with the count works best. The algorithm reserves extra space if the label grows during measurement, so a label that gets shorter at a higher count may leave room unused.

### Layout contract

- `rows` is a positive integer, default 1. `gap` is the distance between items and rows in pixels, default 8. Set the available width on a parent. One row of items uses one row of space even if more are allowed.
- Each item should render one element with a stable key. Wrap bare text in a span. The default container is a div. For a semantic list, use `as="ul"` and supply li children. Only the control gets a library-owned wrapper.
- Import the CSS once. The component controls flex wrapping, alignment and spacing. Use nonshrinking items with no outer margins. Apply padding and borders to an outer container. `className` and `style` target the rows container. Direction is inherited.
- The browser measures items in order and stops at the first one that overflows. The control may be the only visible element. If it is too wide, the collapsed list can be empty.
- Requires React 16.8+ and `ResizeObserver` in the browser. Server rendering emits all items. Hidden items remain mounted with their state and effects intact. The library reserves the `data-row-overflow` attribute to hide them.
- Recomputes on container width, child and layout prop changes. Changes inside an individual child that leave the container width unchanged need a refresh from the parent. The component observes the container and control, with no per-item observers.

### Migrating from TruncatedList

Use the named `TruncatedRows` export and `TruncatedRowsProps` type. Replace the old height calculation and flex styling with `rows` and `gap`. Replace `alwaysShowTruncator` and manual expansion state with `expanded` and `toggle` in your renderer. The old `onResize` callback and arbitrary layout support have been removed.

## Change and verify

| Task | Path or command |
| --- | --- |
| Edit the component, exported `TruncatedRowsProps` or `TruncatorProps` or measurement logic | `packages/react-truncate-list/src/index.tsx` |
| Edit the required CSS | `packages/react-truncate-list/src/styles.css` |
| Edit the demo | `packages/sandbox/src/App.tsx` and `App.css` |
| Add regression coverage | `tests/list.spec.mjs` |
| Lint, build both workspaces and run SSR and Chromium tests | `npm test` |
| Rerun a focused test after changes | `npm run build && npx playwright test -g "Right to left"` |
| Inspect the npm package without publishing | `npm run pack:check` |

Development loads library source directly. Playwright runs against the production build and installs headless Chromium on first `npm test`. Use real browser layout for resize tests. Check that visible items plus the hidden count equal the input count when the indicator fits.

## Release policy

A commit or push to `main` never authorizes an npm release. Leave the version, changelog and tags unchanged during ordinary work.

When the maintainer requests a release, compare the shipped library with the last release tag. Show the maintainer the proposed version and exact entry for `packages/react-truncate-list/CHANGELOG.md` in the existing dated format. Wait for explicit approval before editing release metadata, tagging or publishing.

After approval, set `VERSION` to the agreed version and run `npm version "$VERSION" -w react-truncate-list --no-git-tag-version`. Apply the approved notes. Review the package manifest, root lockfile and changelog together.

Verify with `npm run pack:check` and `npm publish -w react-truncate-list --dry-run`. The publish hook runs `npm test`. Only run `npm publish -w react-truncate-list` with explicit authorization to publish.
