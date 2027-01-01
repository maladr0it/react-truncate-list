import { memo, useDeferredValue, useEffect, useState } from "react";
import { TruncatedRows } from "react-truncate-list";
import { Slider } from "./Slider";
import { useDebouncedResize } from "./useDebouncedResize";
import { mixedCases } from "./stressCases";

const params = new URLSearchParams(location.search);

function size(name: string, fallback: number, max: number) {
  const n = Number(params.get(name));
  return Number.isInteger(n) && n >= 1 && n <= max ? n : fallback;
}

const widths = [84, 114.5, 62, 38.25, 145, 56, 40];
const heights = [24, 52, 32, 20, 36, 64, 28];

function chipSize(pair: number, index: number, mixed: boolean) {
  if (!mixed) return { width: 48 + (index % 3) * 16 };
  return {
    width: widths[(index + pair) % widths.length],
    height: heights[(index * 3 + pair) % heights.length],
  };
}

type RowProps = { index: number; items: number; delay: number; mixed: boolean };

// Width changes only resize the table. Each list responds through its own ResizeObserver.
const StressRow = memo(function StressRow({ index, items, delay, mixed }: RowProps) {
  const onResize = useDebouncedResize(delay);
  const rtl = index % 2 === 1;
  const Tag = rtl ? "li" : "span";
  const pair = Math.floor(index / 2);
  const layout = mixed ? mixedCases[pair % mixedCases.length] : {
    maxRows: [1, 2, undefined, 3][pair % 4],
    maxHeight: index % 8 >= 4 ? 72 : undefined,
    gap: 8,
    label: (n: number) => `+${n}`,
    labelHeight: 32,
  };

  return (
    <tr>
      <td dir={rtl ? "rtl" : "ltr"}>
        <TruncatedRows
          as={rtl ? "ul" : "div"}
          maxRows={layout.maxRows}
          gap={layout.gap}
          style={{ maxHeight: layout.maxHeight }}
          onResize={delay ? onResize : undefined}
          renderTruncator={({ hiddenItemsCount }) => (
            <span className="count" dir="ltr" style={{ height: layout.labelHeight }}>
              {layout.label(hiddenItemsCount)}
            </span>
          )}
        >
          {Array.from({ length: items }, (_, j) => (
            <Tag className="chip" key={j} style={chipSize(pair, j, mixed)}>
              {j + 1}
            </Tag>
          ))}
        </TruncatedRows>
      </td>
    </tr>
  );
});

export function Stress() {
  const [mixed, setMixed] = useState(params.get("layout") !== "uniform");
  const [lists, setLists] = useState(size("lists", 30, 100));
  const [items, setItems] = useState(size("items", 100, 1000));
  const [delay, setDelay] = useState(size("debounce", 0, 5000));
  const [width, setWidth] = useState(size("width", 420, 2000));
  const [running, setRunning] = useState(false);
  const renderedItems = useDeferredValue(items);
  const layout = mixed ? "mixed" : "uniform";

  // Keep the case reproducible without writing browser history on every drag frame.
  useEffect(() => {
    if (running) return;
    const timer = window.setTimeout(() => {
      const query = `?layout=${layout}&lists=${lists}&items=${items}&debounce=${delay}&width=${width}`;
      history.replaceState(null, "", query);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [layout, lists, items, delay, width, running]);

  useEffect(() => {
    if (!running) return;
    let step = 0;
    function resize() {
      setWidth(96 + Math.abs(60 - step) * 12);
      if (step++ < 120) frame = requestAnimationFrame(resize);
      else setRunning(false);
    }
    let frame = requestAnimationFrame(resize);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  return (
    <>
      <div className="inputs stress-inputs">
        <label>
          Layout
          <select value={layout} onChange={(e) => setMixed(e.target.value === "mixed")}>
            <option value="mixed">Mixed heights and labels</option>
            <option value="uniform">Uniform heights</option>
          </select>
        </label>
        <Slider label="Lists" min={1} max={100} value={lists} onChange={setLists} />
        <Slider label="Items per list" min={1} max={1000} value={items} onChange={setItems} />
        <Slider label="Debounce" max={5000} value={delay} text={`${delay} ms`} onChange={setDelay} />
      </div>
      <div className="inputs stress-inputs">
        <Slider
          label="Table width"
          min={1}
          max={2000}
          value={width}
          text={`${width}px`}
          disabled={running}
          onChange={setWidth}
        />
        <button type="button" onClick={() => setRunning(!running)}>
          {running ? "Stop" : "Run resize test"}
        </button>
        <output>{lists * renderedItems} items</output>
        <a href="/stress">Reset</a>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className={mixed ? "preview mixed" : "preview"} style={{ width }}>
          <tbody>
            {Array.from({ length: lists }, (_, i) => (
              <StressRow key={i} index={i} items={renderedItems} delay={delay} mixed={mixed} />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
