import { useMemo, useState } from "react";
import { TruncatedRows, type TruncatorProps } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";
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
  Default: "Select +N to show every city. Select Show less to restore the row limit.",
  "Custom button": "The list measures your button and supplies the count, expanded state and toggle.",
  "Right to left": "Rows start on the right. The count follows the last visible city.",
  "List markup": "The container is a <ul>. Each city is a <li> supplied by the caller.",
};

function cityButton({ hiddenItemsCount, expanded, toggle }: TruncatorProps) {
  return (
    <button type="button" className="custom" aria-expanded={expanded} onClick={toggle}>
      {expanded ? "Show fewer" : `${hiddenItemsCount} more`} <span aria-hidden="true">{expanded ? "↑" : "↓"}</span>
    </button>
  );
}

type Example = keyof typeof examples;

const initial = { width: 60, rows: 2, count: cities.length };

export const App = () => {
  const [example, setExample] = useState<Example>("Default");
  const [width, setWidth] = useState(initial.width);
  const [rows, setRows] = useState(initial.rows);
  const [count, setCount] = useState(initial.count);
  const [resetId, setResetId] = useState(0);
  const semantic = example === "List markup";
  const Tag = semantic ? "li" : "span";

  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => (
        <Tag key={i} className="city">
          {cities[i % cities.length]}
        </Tag>
      )),
    [count, Tag],
  );

  const reset = () => {
    setResetId((id) => id + 1);
    setExample("Default");
    setWidth(initial.width);
    setRows(initial.rows);
    setCount(initial.count);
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
            <button key={name} aria-pressed={example === name} onClick={() => setExample(name)}>
              {name}
            </button>
          ))}
        </div>

        <div className="stage" dir={example === "Right to left" ? "rtl" : "ltr"}>
          <div className="frame" style={{ width: width + "%" }}>
            <TruncatedRows
              key={`${example}-${resetId}`}
              className="list"
              rows={rows}
              gap={8}
              as={semantic ? "ul" : "div"}
              renderTruncator={example === "Custom button" ? cityButton : undefined}
            >
              {items}
            </TruncatedRows>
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
        </div>
      </section>
      <p>{examples[example]}</p>
    </main>
  );
};
