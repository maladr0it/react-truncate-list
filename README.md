# react-truncate-list

`TruncatedList` measures which React children fit in a constrained list and renders a custom indicator for the hidden items.

## Run the local demo

Use Node.js 24 in the [repository](https://github.com/maladr0it/react-truncate-list) root. Run `npm ci` on a fresh checkout.

```sh
npm run playground
```

This opens the playground in a browser. To control the browser yourself, run `npm run dev` and open the URL Vite prints. Change the width, row limit and item count to exercise default, expandable, right-to-left and debounced layouts.

## Integrate in a React app

Install with `npm install react-truncate-list`. Requires React 16.8+ and a browser with `ResizeObserver` or a polyfill loaded before mount.

```tsx
import { TruncatedList } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";

export function Cities({ names }: { names: string[] }) {
  return (
    <TruncatedList
      style={{ display: "flex", flexWrap: "wrap", gap: 8, width: 180, maxHeight: 24, lineHeight: "24px" }}
      renderTruncator={({ hiddenItemsCount }) => <span>+{hiddenItemsCount}</span>}
    >
      {names.map((name, i) => <span key={i}>{name}</span>)}
    </TruncatedList>
  );
}
```

- Import the CSS once. Set a size constraint on the list so overflow can occur. `style` and `className` target the `<ul>`.
- Pass each item as a child. The library wraps it in an `<li>`. Preserve the browser's `[hidden]` behavior when styling list items.
- Keep `renderTruncator` pure. It runs for every possible hidden count, including zero. Set `alwaysShowTruncator` to reserve space for the indicator when all items fit.
- If you supply `onResize`, it receives `{ truncate }`. Call `truncate()` when ready to measure, for example after a debounce.
- Server rendering exposes all items in a scrollable list. Hydration measures the list and hides overflow. An empty list or a list too small for the indicator can have no visible items.

## Change and verify

| Task | Path or command |
| --- | --- |
| Edit the component, exported `TruncatedListProps` or measurement logic | `packages/react-truncate-list/src/index.tsx` |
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
