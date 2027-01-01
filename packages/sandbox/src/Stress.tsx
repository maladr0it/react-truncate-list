import { memo, useEffect, useState } from "react";
import { TruncatedRows, type TruncatedRowsProps } from "react-truncate-list";
import { useDebouncedResize } from "./useDebouncedResize";
import { mixedCases } from "./stressCases";

const params = new URLSearchParams(location.search);

function size(name: string, fallback: number, max: number) {
  const n = Number(params.get(name));
  return Number.isInteger(n) && n >= 1 && n <= max ? n : fallback;
}

const lists = size("lists", 30, 100);
const items = size("items", 100, 1000);
const delay = size("debounce", 0, 5000);
const mixed = params.get("layout") !== "uniform";
const widths = [84, 114.5, 62, 38.25, 145, 56, 40];
const heights = [24, 52, 32, 20, 36, 64, 28];

function chipSize(pair: number, index: number) {
  if (!mixed) return { width: 48 + (index % 3) * 16 };
  return {
    width: widths[(index + pair) % widths.length],
    height: heights[(index * 3 + pair) % heights.length],
  };
}

function DebouncedRows(props: TruncatedRowsProps) {
  const onResize = useDebouncedResize(delay);
  return <TruncatedRows {...props} onResize={onResize} />;
}

const Rows = delay ? DebouncedRows : TruncatedRows;

// Resize just the table. Each list must update from its own ResizeObserver.
const Cases = memo(function Cases() {
  return (
    <tbody>
      {Array.from({ length: lists }, (_, i) => {
        const rtl = i % 2 === 1;
        const Tag = rtl ? "li" : "span";
        const pair = Math.floor(i / 2);
        const layout = mixed ? mixedCases[pair % mixedCases.length] : {
          maxRows: [1, 2, undefined, 3][pair % 4],
          maxHeight: i % 8 >= 4 ? 72 : undefined,
          gap: 8,
          label: (n: number) => `+${n}`,
          labelHeight: 32,
        };
        return (
          <tr key={i}>
            <td dir={rtl ? "rtl" : "ltr"}>
              <Rows
                as={rtl ? "ul" : "div"}
                maxRows={layout.maxRows}
                gap={layout.gap}
                style={{ maxHeight: layout.maxHeight }}
                renderTruncator={({ hiddenItemsCount }) => (
                  <span className="count" dir="ltr" style={{ height: layout.labelHeight }}>
                    {layout.label(hiddenItemsCount)}
                  </span>
                )}
              >
                {Array.from({ length: items }, (_, j) => (
                  <Tag className="chip" key={j} style={chipSize(pair, j)}>
                    {j + 1}
                  </Tag>
                ))}
              </Rows>
            </td>
          </tr>
        );
      })}
    </tbody>
  );
});

export function Stress() {
  const [width, setWidth] = useState(420);
  const [running, setRunning] = useState(false);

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
      <form className="inputs">
        <label>
          Layout
          <select name="layout" defaultValue={mixed ? "mixed" : "uniform"}>
            <option value="mixed">Mixed heights and labels</option>
            <option value="uniform">Uniform heights</option>
          </select>
        </label>
        <label>
          Lists
          <input type="number" name="lists" min="1" max="100" defaultValue={lists} required />
        </label>
        <label>
          Items per list
          <input type="number" name="items" min="1" max="1000" defaultValue={items} required />
        </label>
        <label>
          Debounce (ms)
          <input type="number" name="debounce" min="0" max="5000" defaultValue={delay} />
        </label>
        <button>Load</button>
        <label>
          Table width (px)
          <input type="number" min="1" value={width} disabled={running} onChange={(e) => setWidth(+e.target.value)} />
        </label>
        <button type="button" onClick={() => setRunning(!running)}>
          {running ? "Stop" : "Run resize test"}
        </button>
        <output>{lists * items} items</output>
        <a href="/stress">Reset</a>
      </form>
      <div style={{ overflowX: "auto" }}>
        <table className={mixed ? "preview mixed" : "preview"} style={{ width }}>
          <Cases />
        </table>
      </div>
    </>
  );
}
