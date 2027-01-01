import { memo, useRef, useState } from "react";
import { TruncatedRows } from "react-truncate-list";
import { useDebouncedResize } from "./useDebouncedResize";

const cities = ["Tokyo", "Lisbon", "New York", "Cairo", "Berlin", "Seoul", "Lima", "Kyoto", "Paris", "Vienna"];
const delay = 300;

function cityChips(count: number) {
  return Array.from({ length: count }, (_, i) => (
    <span key={i} className="city">
      {cities[i % cities.length]}
    </span>
  ));
}

type CityListProps = { count: number; rows: number; height: number };

// Resize the parent only. Replacing the children would trigger an immediate fit.
const DebouncedCities = memo(function DebouncedCities({ count, rows, height }: CityListProps) {
  const onResize = useDebouncedResize(delay);
  return (
    <TruncatedRows
      className="debounced"
      maxRows={rows || undefined}
      style={{ maxHeight: height || undefined }}
      onResize={onResize}
      renderTruncator={({ hiddenItemsCount }) => <span className="more">+{hiddenItemsCount} more</span>}
    >
      {cityChips(count)}
    </TruncatedRows>
  );
});

export function App() {
  const [width, setWidth] = useState(420);
  const [count, setCount] = useState(18);
  const [rows, setRows] = useState(2);
  const [height, setHeight] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  function toggle() {
    setExpanded(!expanded);
    requestAnimationFrame(() => button.current?.focus());
  }

  return (
    <>
      <div className="inputs" onChange={() => setExpanded(false)}>
        <label>
          Max width (px)
          <input type="number" min="1" value={width} onChange={(e) => setWidth(+e.target.value)} />
        </label>
        <label>
          Resize both lists
          <input type="range" min="100" max="1000" value={width} onChange={(e) => setWidth(+e.target.value)} />
        </label>
        <label>
          Items
          <input
            type="number"
            min="0"
            max="1000"
            value={count}
            onChange={(e) => setCount(Math.min(+e.target.value, 1000))}
          />
        </label>
        <label>
          Max rows
          <input
            type="number"
            min="1"
            placeholder="None"
            value={rows || ""}
            onChange={(e) => setRows(+e.target.value)}
          />
        </label>
        <label>
          Max height (px)
          <input
            type="number"
            min="1"
            placeholder="None"
            value={height || ""}
            onChange={(e) => setHeight(+e.target.value)}
          />
        </label>
        <a href="/">Reset</a>
      </div>

      <h2>Expand and collapse</h2>
      <div className="preview" style={{ width }}>
        <TruncatedRows
          className="list"
          maxRows={expanded ? undefined : rows || undefined}
          style={{ maxHeight: expanded ? undefined : height || undefined }}
          renderTruncator={({ hiddenItemsCount }) =>
            !expanded && (
              <button type="button" ref={button} aria-expanded={false} onClick={toggle}>
                +{hiddenItemsCount} more
              </button>
            )
          }
        >
          {cityChips(count)}
          {expanded && (
            <button type="button" ref={button} aria-expanded onClick={toggle}>
              Show less
            </button>
          )}
        </TruncatedRows>
        {count === 0 && "No cities"}
      </div>

      <h2>Debounced resize ({delay} ms)</h2>
      <div className="preview" style={{ width }}>
        <DebouncedCities count={count} rows={rows} height={height} />
        {count === 0 && "No cities"}
      </div>
    </>
  );
}
