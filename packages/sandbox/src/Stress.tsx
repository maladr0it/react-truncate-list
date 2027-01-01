import { memo, useDeferredValue, useEffect, useState } from "react";
import { TruncatedRows } from "react-truncate-list";
import { Slider } from "./Slider";
import { stressCases, type StressCase } from "./stressCases";
import { useDebouncedResize } from "./useDebouncedResize";

const params = new URLSearchParams(location.search);

function size(name: string, fallback: number, max: number) {
  const n = Number(params.get(name));
  return Number.isInteger(n) && n >= 1 && n <= max ? n : fallback;
}

type ExampleProps = { layout: StressCase; items: number; delay: number };

// The width slider resizes the parent. Each list responds through its own ResizeObserver.
const Example = memo(function Example({ layout, items, delay }: ExampleProps) {
  const onResize = useDebouncedResize(delay);
  const Tag = layout.rtl ? "li" : "span";

  return (
    <TruncatedRows
      as={layout.rtl ? "ul" : "div"}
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
      {Array.from({ length: items }, (_, i) => (
        <Tag className="chip" key={i} style={layout.chip(i)}>
          {i + 1}
        </Tag>
      ))}
    </TruncatedRows>
  );
});

export function Stress() {
  const [items, setItems] = useState(size("items", 13, 1000));
  const [delay, setDelay] = useState(size("debounce", 0, 5000));
  const [width, setWidth] = useState(size("width", 420, 1000));
  const [running, setRunning] = useState(false);
  const renderedItems = useDeferredValue(items);

  // Keep the case reproducible without writing browser history on every drag frame.
  useEffect(() => {
    if (running) return;
    const timer = window.setTimeout(() => {
      history.replaceState(null, "", `?items=${items}&debounce=${delay}&width=${width}`);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [items, delay, width, running]);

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
        <Slider
          label="Max width"
          min={1}
          max={1000}
          value={width}
          text={`${width}px`}
          disabled={running}
          onChange={setWidth}
        />
        <Slider label="Items" min={1} max={1000} value={items} onChange={setItems} />
        <Slider label="Debounce" max={5000} value={delay} text={`${delay} ms`} onChange={setDelay} />
        <button type="button" onClick={() => setRunning(!running)}>
          {running ? "Stop" : "Run resize test"}
        </button>
        <a href="/stress">Reset</a>
      </div>
      <div className="stress-cases">
        {stressCases.map((layout) => (
          <section key={layout.title}>
            <h2>{layout.title}</h2>
            <p>{layout.hint}</p>
            <div className="preview" dir={layout.rtl ? "rtl" : "ltr"} style={{ maxWidth: width }}>
              <Example layout={layout} items={renderedItems} delay={delay} />
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
