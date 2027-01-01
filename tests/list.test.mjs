// Browser tests. Set CHROME_PATH if Chrome isn't installed in the usual place.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, afterEach, before, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const { CHROME_PATH } = process.env;
const errors = [];
let server, browser, tab;

before(async () => {
  server = await createServer({ configFile: fileURLToPath(new URL("./vite.config.mjs", import.meta.url)) });
  await server.listen();
  browser = await chromium.launch(CHROME_PATH ? { executablePath: CHROME_PATH } : { channel: "chrome" });
  tab = await browser.newPage();
  tab.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  // Exceptions and "ResizeObserver loop" notices.
  await tab.addInitScript(() => window.addEventListener("error", (event) => console.error(event.message)));
  await tab.goto(server.resolvedUrls.local[0]);
  await tab.waitForFunction(() => window.page);
});
after(async () => {
  await browser?.close();
  await server?.close();
});
beforeEach(async () => {
  await run("unmount");
  errors.length = 0;
});
afterEach(() => assert.deepEqual(errors, []));

const run = (name, ...args) => tab.evaluate(([name, args]) => window.page[name](...args), [name, args]);
const widths = (from, to, step) => Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);
const downAndUp = (...range) => [...widths(...range).reverse(), ...widths(...range)];

// Drags the width and checks what is painted in each frame.
const drag = async (selector, sizes, maxRows) => {
  for (const width of sizes) {
    assert.deepEqual(await run("resize", selector, width, maxRows), [], `at ${width}px`);
  }
};

test("fits one and two rows while the width is dragged", async () => {
  await run("render", "simple", { width: 700 });
  await drag("[data-case-list]", downAndUp(95, 695, 12.5), 2);
  await run("render", "normal", { width: 900 });
  await drag("[data-case-list]", downAndUp(95, 1195, 27.5), 1);
});

test("fits a table of lists, in both directions", async () => {
  for (const dir of ["ltr", "rtl"]) {
    await run("render", "nasty", { width: 600, dir });
    await drag("table", downAndUp(60, 600, 180), 1);
  }
});

test("filters", async () => {
  for (const filter of ["", "a", "zzz", "-1", ""]) {
    await run("render", "nasty", { width: 300, filter });
    assert.deepEqual(await run("wrongLists", 1), [], `filter "${filter}"`);
  }
});

test("expands and collapses from the keyboard without losing focus", async () => {
  await run("render", "normal", { width: 400 });
  const [collapsed] = await run("read");
  const focused = () => tab.evaluate(() => document.activeElement.textContent);
  await tab.focus("[data-case-more]:visible");
  await tab.keyboard.press("Enter");
  assert.deepEqual(await run("read"), [{ items: 15, more: "Show less" }]);
  assert.equal(await focused(), "Show less");
  await tab.keyboard.press("Enter");
  assert.deepEqual(await run("read"), [collapsed]);
  assert.equal(await focused(), collapsed.more);
});

test("has no truncator when everything fits", async () => {
  await run("render", "normal", { width: 400 });
  await run("resize", "[data-case-list]", 3000);
  assert.deepEqual(await run("read"), [{ items: 15, more: "" }]);
});

test("keeps the truncator while expanded, so the list can be collapsed", async () => {
  await run("render", "normal", { width: 400 });
  await tab.click("[data-case-more]:visible");
  await run("resize", "[data-case-list]", 3000);
  assert.deepEqual(await run("read"), [{ items: 15, more: "Show less" }]);
  await tab.click("[data-case-more]:visible");
  assert.deepEqual(await run("read"), [{ items: 15, more: "" }]);
});

// In the height case a row holds four items and n rows are 28 * n - 8 pixels high.
const fitHeight = async (props) => {
  await run("render", "height", { width: 400, ...props });
  return (await run("read"))[0];
};
const shown = (items, total = 20) => ({ items, more: items < total ? `+${total - items}` : "" });

test("shows every item without a limit", async () => {
  assert.deepEqual(await fitHeight({}), shown(20));
  assert.deepEqual(await fitHeight({ maxRows: null }), shown(20));
});

test("stops at a CSS height or max-height", async () => {
  assert.deepEqual(await fitHeight({ style: { maxHeight: 48 } }), shown(7));
  assert.deepEqual(await fitHeight({ style: { maxHeight: 60 } }), shown(7));
  assert.deepEqual(await fitHeight({ style: { height: 76 } }), shown(11));
  assert.deepEqual(await fitHeight({ className: "case-capped" }), shown(7));
  assert.deepEqual(await fitHeight({ count: 8, style: { maxHeight: 48 } }), shown(8, 8));
  assert.deepEqual(await fitHeight({ style: { maxHeight: 10 } }), shown(0));
});

test("stops at whichever limit comes first", async () => {
  assert.deepEqual(await fitHeight({ maxRows: 3, style: { maxHeight: 48 } }), shown(7));
  assert.deepEqual(await fitHeight({ maxRows: 1, style: { maxHeight: 48 } }), shown(3));
  assert.deepEqual(await fitHeight({ maxRows: 2, style: { height: 200 } }), shown(7));
});

test("follows the height of its parent", async () => {
  await fitHeight({ style: { height: "100%" }, box: { height: 48 } });
  for (const [height, items] of [
    [48, 7],
    [110, 15],
    [30, 3],
    [200, 20],
    [48, 7],
  ]) {
    await tab.evaluate((height) => (document.querySelector("[data-case-list]").style.height = `${height}px`), height);
    await run("resize", "[data-case-list]", 400);
    assert.deepEqual(await run("read"), [shown(items)], `at ${height}px`);
  }
  await run("unmount");
  assert.deepEqual(await fitHeight({ style: { maxHeight: "50%" }, box: { height: 100 } }), shown(7));
});

test("keeps items out of the padding and border", async () => {
  const style = { maxHeight: 70, padding: 10, border: "2px solid" };
  // 46 pixels inside, two short of a second row.
  assert.deepEqual(await fitHeight({ style }), shown(3));
  assert.deepEqual(await fitHeight({ style: { ...style, maxHeight: 72 } }), shown(7));
  for (const scale of [0.5, 1.5]) {
    const box = { transform: `scale(${scale})`, transformOrigin: "0 0" };
    assert.deepEqual(await fitHeight({ style, box }), shown(3), `scale ${scale}`);
    assert.deepEqual(await fitHeight({ style: { ...style, maxHeight: 72 }, box }), shown(7), `scale ${scale}`);
  }
});

test("expands a height-limited list when its CSS limit is lifted", async () => {
  await fitHeight({ style: { maxHeight: 48 }, expandable: true });
  await tab.click("[data-case-more]:visible");
  assert.deepEqual(await run("read"), [{ items: 20, more: "less" }]);
  await tab.click("[data-case-more]:visible");
  assert.deepEqual(await run("read"), [shown(7)]);
});

test("doesn't stretch in a tall flex column", async () => {
  await fitHeight({ maxRows: 1, box: { display: "flex", flexDirection: "column", height: 300 } });
  assert.equal(await tab.evaluate(() => document.querySelector("ul").offsetHeight), 20);
});

test("a menu lists the hidden items and stays open while resizing", async () => {
  await run("render", "nasty", { width: 500, filter: "" });
  await tab.click("[data-case-more]:visible");
  for (const width of [500, 250]) {
    await run("resize", "table", width);
    const { more } = (await run("read")).find((list) => list.more);
    assert.equal((await tab.textContent(".case-menu:visible")).split(", ").length, parseInt(more));
  }
});

test("takes the free space in a flex row, also when it was hidden at first", async () => {
  await run("render", "flexRow", { width: 260, hidden: true });
  await tab.evaluate(() => (document.querySelector("#root > div").style.display = "flex"));
  for (const width of [260, 110, 260]) {
    await drag("#root > div", [width], 1);
    const spaceAfterButton = await tab.evaluate(() => {
      const [row, button] = ["#root > div", "button"].map((s) => document.querySelector(s).getBoundingClientRect());
      return Math.round(row.right - button.right);
    });
    assert.equal(spaceAfterButton, 0);
  }
});

test("fits again when an item grows", async () => {
  await run("render", "normal", { width: 700 });
  await tab.evaluate(
    () => (document.querySelector("[data-case-item]").textContent = "Anxiety and everything around it"),
  );
  await run("resize", "[data-case-list]", 700);
  assert.deepEqual(await run("wrongLists", 1), []);
});

test("renders on the server and hydrates", async () => {
  await run("renderOnServer", "normal", { width: 400 });
  assert.deepEqual(await run("read"), [{ items: 15, more: "" }]);
  assert.equal(await tab.locator("[data-fitted]").count(), 0);
  await run("hydrate", "normal", { width: 400 });
  assert.deepEqual(await run("wrongLists", 2), []);
  assert.equal(await tab.locator("[data-fitted]").count(), 1);
});

test("the CommonJS build loads", () => {
  const { TruncatedList } = createRequire(import.meta.url)("../packages/react-truncate-list");
  assert.equal(typeof TruncatedList, "function");
});
