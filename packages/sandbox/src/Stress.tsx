import { memo, useEffect, useRef, useState } from "react";
import { TruncatedRows, type TruncatedRowsProps } from "react-truncate-list";

const params = new URLSearchParams(location.search);

function size(name: string, fallback: number, max: number) {
  const n = Number(params.get(name));
  return Number.isInteger(n) && n >= 1 && n <= max ? n : fallback;
}

const lists = size("lists", 30, 100);
const items = size("items", 100, 1000);
const delay = size("debounce", 0, 5000);

// Each table cell needs its own timer so other cells cannot cancel its resize.
function DebouncedRows(props: TruncatedRowsProps) {
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <TruncatedRows
      {...props}
      onResize={({ truncate }) => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(truncate, delay);
      }}
    />
  );
}

const Rows = delay ? DebouncedRows : TruncatedRows;

// Resize just the table. Each list must update from its own ResizeObserver.
const Cases = memo(function Cases() {
  return (
    <tbody>
      {Array.from({ length: lists }, (_, i) => {
        const rtl = i % 2 === 1;
        const Tag = rtl ? "li" : "span";
        const maxRows = [1, 2, undefined, 3][Math.floor(i / 2) % 4];
        return (
          <tr key={i}>
            <td dir={rtl ? "rtl" : "ltr"}>
              <Rows
                as={rtl ? "ul" : "div"}
                maxRows={maxRows}
                style={{ maxHeight: i % 8 >= 4 ? 72 : undefined }}
                renderTruncator={({ hiddenItemsCount }) => (
                  <span className="count" dir="ltr">
                    +{hiddenItemsCount}
                  </span>
                )}
              >
                {Array.from({ length: items }, (_, j) => (
                  <Tag className="chip" style={{ width: 48 + (j % 3) * 16 }} key={j}>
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
        <table className="preview" style={{ width }}>
          <Cases />
        </table>
      </div>
    </>
  );
}
