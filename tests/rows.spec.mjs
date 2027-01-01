import { expect, test } from "@playwright/test";
import { build } from "vite";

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
  const label = page.locator(".truncated-rows__control span");
  await render(11);
  await expect(label).toHaveText("+9");
  expect(await render(2)).toEqual([]);
  await expect(page.locator(".chip:visible")).toHaveCount(2);
  await render(11);
  expect(await render(0)).toEqual([]);
  await render(11);
  expect([...new Set(await render(4))]).toEqual([2]);
  await expect(label).toHaveAttribute("title", "ITEM 3");
});

test("filtering keeps the same control focused while overflow remains", async ({ page }) => {
  await page.evaluate(() => globalThis.rows.render(11));
  const label = page.locator(".truncated-rows__control span");
  await label.focus();
  await page.evaluate(() => globalThis.rows.render(6));
  await expect(label).toHaveText("+4");
  await expect(label).toBeFocused();
});

test("reserving the label width gives the same cutoff across the digit boundary", async ({ page }) => {
  await page.addStyleTag({ content: ".truncated-rows__control span { width: 3ch }" });
  await page.evaluate(() => globalThis.rows.render(11));
  const label = page.locator(".truncated-rows__control span");
  const main = page.locator("main");
  for (const [width, count] of [[224, 10], [230, 9], [210, 10], [230, 9], [224, 10]]) {
    await main.evaluate((el, w) => { el.style.width = w + "px"; }, width);
    await expect(label).toHaveText("+" + count);
    await expect(page.locator(".chip:visible")).toHaveCount(11 - count);
  }
});

test("a ref can remeasure changed items before the first resize", async ({ page }) => {
  await page.evaluate(() => globalThis.rows.render(11));
  const label = page.locator(".truncated-rows__control span");
  await expect(label).toHaveText("+9");
  await page.addStyleTag({ content: ".chip { width: 70px }" });
  await page.evaluate(() => globalThis.rows.ref.current.truncate());
  await expect(label).toHaveText("+8");
  await expect(page.locator(".chip:visible")).toHaveCount(3);
});
