import { useMemo, useState } from "react";
import { TruncatedList } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";
import { useDebouncedCallback } from "use-debounce";
import "./App.css";

const cities = [
  "Tokyo",
  "Lisbon",
  "New York",
  "Cairo",
  "Berlin",
  "Seoul",
  "Lima",
  "Kyoto",
  "Paris",
  "Vienna",
  "Melbourne",
  "São Paulo",
  "Madrid",
  "Oslo",
  "Toronto",
  "Hanoi",
  "Perth",
  "Rome",
];

const examples = {
  Default: "Only the items that fit are shown. The last tag counts the hidden cities.",
  Expandable: "Select the last tag to show all cities, then collapse the list again.",
  "Right to left": "The list starts on the right and the count follows the last visible city.",
  Debounced: "The list waits until you stop resizing before updating the count.",
};

type Example = keyof typeof examples;

const initial = { width: 60, rows: 2, count: cities.length };

export const App = () => {
  const [example, setExample] = useState<Example>("Default");
  const [width, setWidth] = useState(initial.width);
  const [rows, setRows] = useState(initial.rows);
  const [count, setCount] = useState(initial.count);
  const [expanded, setExpanded] = useState(false);
  const [delay, setDelay] = useState(1000);

  // Raising max-height may not resize a truncated list. Refresh the children
  // when the limit changes, but keep them stable for debounced width changes.
  const { items, maxHeight } = useMemo(
    () => ({
      maxHeight: `calc(${rows} * var(--tag-height) + ${rows - 1} * var(--gap))`,
      items: Array.from({ length: count }, (_, i) => (
        <span key={i} className="city">
          {cities[i % cities.length]}
        </span>
      )),
    }),
    [count, rows],
  );
  const handleResize = useDebouncedCallback(({ truncate }: { truncate: () => void }) => truncate(), delay);

  const reset = () => {
    setExample("Default");
    setExpanded(false);
    setWidth(initial.width);
    setRows(initial.rows);
    setCount(initial.count);
    setDelay(1000);
  };

  return (
    <main>
      <header>
        <strong>
          <span className="mark" aria-hidden="true">
            •••
          </span>{" "}
          react-truncate-list
        </strong>
        <a href="https://github.com/maladr0it/react-truncate-list">GitHub ↗</a>
      </header>

      <div className="heading">
        <h1>Playground</h1>
        <button onClick={reset}>↺ Reset</button>
      </div>

      <section aria-label="List playground">
        <div className="examples" role="group" aria-label="Example">
          {(Object.keys(examples) as Example[]).map((name) => (
            <button
              key={name}
              aria-pressed={example === name}
              onClick={() => {
                setExample(name);
                setExpanded(false);
              }}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="stage" dir={example === "Right to left" ? "rtl" : "ltr"}>
          <div className="frame" style={{ width: width + "%" }}>
            <TruncatedList
              key={example}
              className="list"
              style={{ maxHeight: expanded ? undefined : maxHeight }}
              alwaysShowTruncator={expanded}
              onResize={example === "Debounced" ? handleResize : undefined}
              renderTruncator={({ hiddenItemsCount }) =>
                example === "Expandable" ? (
                  <button className="more" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
                    {hiddenItemsCount ? hiddenItemsCount + " more" : "Show less"}
                  </button>
                ) : (
                  <span className="more" dir="ltr">
                    +{hiddenItemsCount}
                  </span>
                )
              }
            >
              {items}
            </TruncatedList>
            {count === 0 && <span>No cities</span>}
          </div>
        </div>

        <div className="controls">
          <label>
            List width <span aria-hidden="true">{width}%</span>
            <input
              type="range"
              min="20"
              max="100"
              value={width}
              aria-valuetext={width + "%"}
              onChange={(e) => setWidth(+e.target.value)}
            />
          </label>
          <label>
            Max rows <span aria-hidden="true">{rows}</span>
            <input type="range" min="1" max="5" value={rows} onChange={(e) => setRows(+e.target.value)} />
          </label>
          <label>
            Items <span aria-hidden="true">{count}</span>
            <input type="range" min="0" max="120" value={count} onChange={(e) => setCount(+e.target.value)} />
          </label>
          {example === "Debounced" && (
            <label>
              Delay
              <select value={delay} onChange={(e) => setDelay(+e.target.value)}>
                <option value="100">100 ms</option>
                <option value="1000">1000 ms</option>
              </select>
            </label>
          )}
        </div>
      </section>
      <p>{examples[example]}</p>
    </main>
  );
};
