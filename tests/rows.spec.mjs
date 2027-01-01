import { expect, test } from "@playwright/test";
import { build } from "vite";
import { waitForResize } from "./resize.mjs";

// Exercise the package with a caller that can inspect every render, including
// the ones React replaces before the browser paints.
let bundle;
test.beforeAll(async () => {
  const result = await build({
    configFile: false,
    logLevel: "error",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      write: false,
      lib: { entry: "tests/rows.fixture.jsx", formats: ["iife"], name: "rows", fileName: "rows" },
    },
  });
  bundle = [result].flat()[0].output;
});

test.beforeEach(async ({ page }) => {
  await page.setContent("<!doctype html><style>main{width:240px;font:16px monospace}.chip{width:100px}</style><main></main>");
  await page.addStyleTag({ content: bundle.find((file) => file.fileName.endsWith(".css")).source });
  await page.addScriptTag({ content: bundle.find((file) => file.type === "chunk").code });
});

test("filtering never passes the previous list's hidden count to the new renderer", async ({ page }) => {
  const render = (length) => page.evaluate((n) => globalThis.rows.render(n), length);
  const label = page.locator(".truncated-rows__control span:visible");
  await render(11);
  await expect(label).toHaveText("+9");
  expect(await render(2)).toEqual([2, 1]);
  await expect(label).toHaveCount(0);
  await expect(page.locator(".chip:visible")).toHaveCount(2);
  await render(11);
  expect(await render(0)).toEqual([]);
  await render(11);
  expect(await render(4)).toEqual([4, 3, 2, 1]);
  await expect(label).toHaveText("+2");
  await expect(label).toHaveAttribute("title", "ITEM 3");
});

test("keyed chips retain their state when hidden and when a sibling is filtered out", async ({ page }) => {
  const render = (names) => page.evaluate((keys) => globalThis.rows.renderCounters(keys), names);
  await render(["A", "B", "C", "D"]);
  await page.getByRole("button", { name: "B 0" }).click();
  await expect(page.getByText("B 1")).toBeVisible();
  await render(["A", "C", "B", "D"]);
  await expect(page.getByText("B 1")).toHaveCount(1);
  await expect(page.getByText("B 1")).toBeHidden();
  await render(["C", "B", "D"]);
  await expect(page.getByRole("button")).toHaveText(["C 0", "B 1"]);
});

test("filtering keeps the same control focused while overflow remains", async ({ page }) => {
  await page.evaluate(() => globalThis.rows.render(11));
  const label = page.locator(".truncated-rows__control span:visible");
  await label.focus();
  await page.evaluate(() => globalThis.rows.render(6));
  await expect(label).toHaveText("+4");
  await expect(label).toBeFocused();
});

test("refitting preserves the focused action within a custom control", async ({ page }) => {
  await page.addStyleTag({ content: "button, input { box-sizing: border-box; width: 30px; padding: 0 }" });
  await page.evaluate(() => globalThis.rows.render(7, "actions"));
  const second = page.getByRole("button").nth(1);
  await second.focus();
  await page.evaluate(() => globalThis.rows.ref.current.truncate());
  await expect(second).toBeFocused();
  await page.getByRole("textbox", { name: "Find in 6" }).focus();
  await page.locator("main").evaluate((el) => { el.style.width = "300px"; });
  await expect(page.getByRole("textbox", { name: "Find in 5" })).toBeFocused();
  await page.locator("main").evaluate((el) => { el.style.width = "50px"; });
  await expect(page.getByRole("button", { name: "+" })).toBeFocused();
});

test("app display rules cannot reveal the unused controls", async ({ page }) => {
  await page.addStyleTag({ content: "main div { display: flex }" });
  await page.evaluate(() => globalThis.rows.render(7));
  await expect(page.locator(".truncated-rows__control span:visible")).toHaveText(["+5"]);
  await expect(page.locator(".chip:visible")).toHaveCount(2);
});

test("only max-height limits rows when a fixed height reserves less space", async ({ page }) => {
  await page.addStyleTag({ content: `
    .truncated-rows { height: 20px; max-height: 40px }
    .chip { width: 80px; height: 20px }
    .truncated-rows__control span { width: 30px; height: 20px }
  ` });
  await page.evaluate(() => globalThis.rows.render(10, "count", 3));
  await expect(page.locator(".chip:visible")).toHaveCount(5);
  await expect(page.locator(".truncated-rows__control span:visible")).toHaveText("+5");
});

for (const smaller of [9, 99]) {
  test(`auto-sized labels reclaim a chip when +${smaller + 1} shrinks to +${smaller}`, async ({ page }) => {
    const main = page.locator("main");
    const label = page.locator(".truncated-rows__control span:visible");
    const chips = page.locator(".chip:visible");
    const digits = String(smaller).length;
    const resize = async (chars, count) => {
      await main.evaluate((el, ch) => { el.style.width = `calc(200px + ${ch}ch)`; }, chars);
      await expect(label).toHaveText("+" + count);
      await expect(chips).toHaveCount(smaller + 2 - count);
      await expect(label).toBeFocused();
    };
    await page.evaluate((n) => globalThis.rows.render(n), smaller + 2);
    await label.focus();
    // Exactly one of the two labels fits after the second 100px chip.
    await resize(digits + 1.5, smaller);
    await resize(digits + 0.5, smaller + 1);
    await resize(digits + 1.5, smaller);
    await page.evaluate(() => globalThis.rows.ref.current.truncate());
    await expect(label).toHaveText("+" + smaller);
    await expect(chips).toHaveCount(2);
  });
}

test("a label can gain a digit while displacing narrow chips", async ({ page }) => {
  await page.addStyleTag({
    content: "main { width: 20.5ch; line-height: 24px } .chip { width: 2ch; overflow: hidden; white-space: nowrap }",
  });
  // Ten chips fit alone. Making room for +9 leaves nine chips, then +10
  // needs another character, so eight chips and +11 fit on the row.
  await page.evaluate(() => globalThis.rows.render(19));
  await expect(page.locator(".chip:visible")).toHaveCount(8);
  await expect(page.locator(".truncated-rows__control span:visible")).toHaveText("+11");
  await expect(page.locator("main")).toHaveCSS("height", "24px");
});

test("a two-character count can turn into a sentence and back on the same row", async ({ page }) => {
  await page.addStyleTag({ content: "main { width: 38.5ch } .chip { width: 3ch }" });
  await page.evaluate(() => globalThis.rows.render(21, "jump"));
  const label = page.locator(".truncated-rows__control span:visible");
  const chips = page.locator(".chip:visible");
  await expect(label).toHaveText("+9");
  await expect(chips).toHaveCount(12);
  // Losing two characters bumps +9 to a 31-character label, displacing 11 chips.
  await page.locator("main").evaluate((el) => { el.style.width = "36.5ch"; });
  await expect(label).toHaveText("Show all 20 remaining locations");
  await expect(chips).toHaveCount(1);
  await page.locator("main").evaluate((el) => { el.style.width = "38.5ch"; });
  await expect(label).toHaveText("+9");
  await expect(chips).toHaveCount(12);
});

test("switching to a smaller or silent renderer frees space without a resize", async ({ page }) => {
  const render = (mode) => page.evaluate((value) => globalThis.rows.render(11, value), mode);
  const chips = page.locator(".chip:visible");
  await render("wide");
  await expect(chips).toHaveCount(1);
  await render("count");
  await expect(chips).toHaveCount(2);
  await render("wide");
  await render("silent");
  await expect(chips).toHaveCount(2);
  await expect(page.locator(".truncated-rows__control")).toBeHidden();
});

test("no visible label when every candidate is one chip too wide", async ({ page }) => {
  await page.addStyleTag({ content: "main { width: 792px } .chip { width: 8px }" });
  const calls = await page.evaluate(() => globalThis.rows.render(100, "growing"));
  expect(calls).toHaveLength(100);
  await expect(page.locator(".chip:visible")).toHaveCount(99);
  await expect(page.locator(".truncated-rows__control")).toBeHidden();
});

test("a shorter label at a larger count fits even after nine oversized labels", async ({ page }) => {
  await page.addStyleTag({ content: "main { width: 160px } .chip { width: 10px }" });
  await page.evaluate(() => globalThis.rows.render(20, "shrinking"));
  // Sixteen fit alone. Counts 4 through 12 are too wide even on an empty row.
  await expect(page.locator(".chip:visible")).toHaveCount(7);
  await expect(page.locator(".truncated-rows__control span:visible")).toHaveText("+13");
  await page.evaluate(() => { globalThis.rows.calls.length = 0; });
  await page.locator("main").evaluate((el) => { el.style.width = "90px"; });
  await expect(page.locator(".truncated-rows__control span:visible")).toHaveText("+15");
  expect(await page.evaluate(() => globalThis.rows.calls)).toEqual([]);
});

test("a fixed-width label keeps its reserved space across the digit boundary", async ({ page }) => {
  await page.addStyleTag({ content: ".truncated-rows__control span { width: 3ch }" });
  await page.evaluate(() => globalThis.rows.render(11));
  const label = page.locator(".truncated-rows__control span:visible");
  const main = page.locator("main");
  for (const [width, count] of [[224, 10], [230, 9], [210, 10], [230, 9], [224, 10]]) {
    await main.evaluate((el, w) => { el.style.width = w + "px"; }, width);
    await expect(label).toHaveText("+" + count);
    await expect(page.locator(".chip:visible")).toHaveCount(11 - count);
  }
});

test("a ref can remeasure changed items before the first resize", async ({ page }) => {
  await page.evaluate(() => globalThis.rows.render(11));
  const label = page.locator(".truncated-rows__control span:visible");
  await expect(label).toHaveText("+9");
  await page.addStyleTag({ content: ".chip { width: 70px }" });
  await page.evaluate(() => globalThis.rows.ref.current.truncate());
  await expect(label).toHaveText("+8");
  await expect(page.locator(".chip:visible")).toHaveCount(3);
});

test("a chip can refit the list from a layout effect during a parent update", async ({ page }) => {
  const label = page.locator(".truncated-rows__control span:visible");
  await page.evaluate(() => globalThis.rows.renderChipWidth(100));
  await expect(label).toHaveText("+10");
  await page.evaluate(() => globalThis.rows.renderChipWidth(140));
  await expect(label).toHaveText("+11");
  await expect(page.locator(".chip:visible")).toHaveCount(1);
});

test("only the container resizes automatically and a saved callback uses the latest list", async ({ page }) => {
  await page.evaluate(() => globalThis.rows.renderStable("first"));
  const label = page.locator(".truncated-rows__control span:visible");
  await expect(label).toHaveText("+9");
  await page.addStyleTag({ content: ".truncated-rows__control span { width: 90px }" });
  // Wait for resize delivery and the scheduled frame before checking for unwanted fits.
  await waitForResize(label);
  await page.evaluate(() => new Promise((resolve) => {
    globalThis.requestAnimationFrame(() => globalThis.requestAnimationFrame(resolve));
  }));
  await expect(label).toHaveText("+9");
  await page.evaluate(() => globalThis.rows.renderStable("second"));
  await expect(label).toHaveText("+9");
  await page.evaluate(() => globalThis.rows.ref.current.truncate());
  await expect(label).toHaveText("+10");

  await page.locator("main").evaluate((el) => { el.style.width = "300px"; });
  const handlers = () => page.evaluate(() => globalThis.rows.resizes.map((event) => event.handler));
  await expect.poll(handlers).toEqual(["second"]);
  await expect(label).toHaveText("+10");
  await page.evaluate(() => globalThis.rows.changeChildren());
  await expect(label).toHaveText("+2");
  await page.evaluate(() => globalThis.rows.render(4, "wide"));
  await expect(label).toHaveText("+3 more");
  await page.evaluate(() => globalThis.rows.resizes[0].truncate());
  await expect(label).toHaveText("+3 more");
});

test("changing only renderTruncator can reclaim space with stable children", async ({ page }) => {
  await page.addStyleTag({ content: ".truncated-rows__control span { width: 90px }" });
  await page.evaluate(() => globalThis.rows.renderStable("initial"));
  await expect(page.locator(".chip:visible")).toHaveCount(1);
  await page.evaluate(() => globalThis.rows.changeRenderer());
  await expect(page.locator(".chip:visible")).toHaveCount(2);
});

async function mountTable(page, options = {}) {
  await page.evaluate((args) => {
    globalThis.errors = [];
    globalThis.addEventListener("error", (event) => globalThis.errors.push(event.message));
    globalThis.rows.renderTable(args);
  }, options);
}

async function resizeTable(page, width) {
  await page.locator("table").evaluate((table, w) => { table.style.width = w + "px"; }, width);
}

async function checkTable(page, lists, items, oneRow, twoRows) {
  const expected = Array.from({ length: lists }, (_, i) => {
    const visible = i % 8 < 2 ? oneRow : twoRows;
    return [visible, visible === items ? "" : "+" + (items - visible), true];
  });
  await expect
    .poll(() =>
      page.locator("td > *").evaluateAll((boxes) =>
        boxes.map((box) => {
          const bounds = box.getBoundingClientRect();
          const shown = Array.from(box.children).filter((el) => el.getClientRects().length);
          const inside = shown.every((el) => {
            const r = el.getBoundingClientRect();
            return r.left >= bounds.left && r.right <= bounds.right && r.bottom <= bounds.bottom;
          });
          return [
            shown.filter((el) => el.matches(".chip")).length,
            box.lastElementChild.hidden ? "" : box.lastElementChild.innerText,
            inside,
          ];
        }),
      ),
    )
    .toEqual(expected);
  expect(await page.evaluate(() => globalThis.errors)).toEqual([]);
}

test("resizing table cells respects both directions and both limits without observer errors", async ({ page }) => {
  await mountTable(page);
  await expect(page.locator("td[dir=rtl] > ul > li.chip")).toHaveCount(24);
  await expect(page.locator("td[dir=ltr] > div > span.chip")).toHaveCount(24);
  // Chips cycle through widths of 48, 64 and 80px with 8px gaps and a 56px control.
  for (const [width, oneRow, twoRows] of [
    [350, 4, 6],
    [130, 1, 2],
    [320, 3, 6],
    [65, 0, 1],
    [510, 6, 6],
    [150, 1, 3],
    [350, 4, 6],
  ]) {
    await resizeTable(page, width);
    await checkTable(page, 8, 6, oneRow, twoRows);
  }
});

test("a long list reveals more items after widening", async ({ page }) => {
  await mountTable(page, { lists: 2, items: 1000 });
  await resizeTable(page, 130);
  await checkTable(page, 2, 1000, 1, 1);
  await resizeTable(page, 2000);
  await checkTable(page, 2, 1000, 27, 27);
});

test("revealing hundreds of chips batches browser layouts", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "LayoutCount is a Chromium metric");
  await page.addStyleTag({ content: `
    main { width: 20px }
    .chip, .truncated-rows__control span { width: 20px; height: 20px; overflow: hidden }
  ` });
  await page.evaluate(() => globalThis.rows.render(500, "count", 10));
  const chips = page.locator(".chip:visible");
  await expect(chips).toHaveCount(9);

  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  const layouts = async () => (await session.send("Performance.getMetrics")).metrics
    .find((metric) => metric.name === "LayoutCount").value;
  const before = await layouts();
  await page.locator("main").evaluate((el) => { el.style.width = "1000px"; });
  await expect(chips).toHaveCount(500);
  // Count layouts instead of timing a frame on a shared CI machine.
  expect(await layouts() - before).toBeLessThan(20);
});

test("debounced cells wait for the last resize and update independently", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  await mountTable(page, { items: 5, delay: 200 });
  await checkTable(page, 8, 5, 5, 5);
  await page.clock.pauseAt(new Date("2026-01-01T12:01:00Z"));

  const resize = async (value) => {
    await resizeTable(page, value);
    await waitForResize(page.locator("table"));
    await page.clock.runFor(125);
  };
  await resize(320);
  await resize(130);
  // The first deadline has passed, but the second resize reset every timer.
  await expect(page.locator(".count:visible")).toHaveCount(0);
  await page.clock.runFor(125);
  await checkTable(page, 8, 5, 1, 2);

  // A responsive label changes size during a drag that returns to its starting width.
  // The callback must still run a fresh fit after the final debounce interval.
  await resize(320);
  await page.addStyleTag({ content: ".chip { width: 36px !important }" });
  await resize(130);
  await expect(page.locator(".count:visible")).toHaveCount(8);
  await page.clock.runFor(125);
  await checkTable(page, 8, 5, 1, 5);
});
