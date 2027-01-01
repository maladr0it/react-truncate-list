import { memo, useRef, useState } from "react";
import { TruncatedRows } from "react-truncate-list";
import { useDebouncedResize } from "./useDebouncedResize";

const cities = ["Tokyo", "Lisbon", "New York", "Cairo", "Berlin", "Seoul", "Lima", "Kyoto", "Paris", "Vienna"];
const delay = 300;

type SliderProps = {
  label: string;
  min?: number;
  max: number;
  value: number;
  text?: string;
  onChange: (value: number) => void;
};

function Slider({ label, min = 0, max, value, text, onChange }: SliderProps) {
  return (
    <label className="slider">
      {label}
      <span aria-hidden="true">{text ?? value}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        aria-valuetext={text}
        onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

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
  const moreButton = useRef<HTMLButtonElement>(null);
  const lessButton = useRef<HTMLButtonElement>(null);

  function toggle() {
    const next = expanded ? moreButton : lessButton;
    setExpanded(!expanded);
    requestAnimationFrame(() => next.current?.focus());
  }

  return (
    <>
      <div className="inputs" onChange={() => setExpanded(false)}>
        <Slider label="Max width" min={1} max={1000} value={width} text={`${width}px`} onChange={setWidth} />
        <Slider
          label="Max height"
          max={400}
          value={height}
          text={height ? `${height}px` : "None"}
          onChange={setHeight}
        />
        <Slider label="Items" max={1000} value={count} onChange={setCount} />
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
              <button type="button" ref={moreButton} aria-expanded={false} onClick={toggle}>
                +{hiddenItemsCount} more
              </button>
            )
          }
        >
          {cityChips(count)}
          {expanded && (
            <button type="button" ref={lessButton} aria-expanded onClick={toggle}>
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
