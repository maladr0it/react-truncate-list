import { expect, test } from "@playwright/test";
import { stressCases } from "../packages/sandbox/src/stressCases.ts";
import { waitForResize } from "./resize.mjs";

// ResizeObserver errors arrive on window, even when Playwright sees no pageerror.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    globalThis.errors = [];
    globalThis.addEventListener("error", (event) => globalThis.errors.push(event.message));
  });
});

// Ask the browser to wrap each possible prefix with its own label. The reference
// list has no truncation logic, no hidden chips and no clipped height.
async function checkExamples(page, items) {
  const boxes = page.locator(".preview > .truncated-rows");
  const cases = stressCases.map(({ label, maxRows, maxHeight, labelHeight }) => ({
    maxRows, maxHeight, labelHeight,
    labels: Array.from({ length: items + 1 }, (_, n) => label(n)),
  }));
  const expected = await boxes.evaluateAll((lists, cases) => lists.map((list, i) => {
    const { maxRows, maxHeight, labelHeight, labels } = cases[i];
    const probe = list.cloneNode(false);
    Object.assign(probe.style, {
      position: "fixed", top: "0", left: "-5000px", visibility: "hidden",
      width: list.getBoundingClientRect().width + "px", maxHeight: "none",
    });
    list.after(probe);
    const chips = list.querySelectorAll(".chip");
    const control = list.lastElementChild.cloneNode(false);
    control.hidden = false;
    const label = control.appendChild(list.ownerDocument.createElement("span"));
    label.className = "count";
    label.dir = "ltr";
    label.style.height = labelHeight + "px";

    function fits() {
      const box = probe.getBoundingClientRect();
      const rects = Array.from(probe.children, (el) => el.getBoundingClientRect());
      return box.height <= (maxHeight ?? Infinity)
        && new Set(rects.map((r) => r.top)).size <= (maxRows ?? Infinity)
        && rects.every((r) => r.left >= box.left && r.right <= box.right);
    }

    let plain = 0, best = -1;
    for (let n = 0; fits(); n++) {
      plain = n;
      if (n === chips.length) break;
      label.textContent = labels[chips.length - n];
      probe.append(control);
      if (fits()) best = n;
      control.remove();
      const chip = probe.appendChild(chips[n].cloneNode(true));
      chip.removeAttribute("data-row-overflow");
    }
    probe.remove();
    const overflow = plain < chips.length && best >= 0;
    const shown = overflow ? best : plain;
    return {
      ids: Array.from(chips).slice(0, shown).map((el) => el.textContent),
      label: overflow ? labels[chips.length - shown] : "",
      inside: true,
    };
  }), cases);

  await expect.poll(() => boxes.evaluateAll((lists) => lists.map((list) => {
    const box = list.getBoundingClientRect();
    const visible = Array.from(list.querySelectorAll(".chip, .count")).filter((el) => el.getClientRects().length);
    return {
      ids: visible.filter((el) => el.matches(".chip")).map((el) => el.textContent),
      label: visible.find((el) => el.matches(".count"))?.textContent ?? "",
      inside: visible.every((el) => {
        const r = el.getBoundingClientRect();
        return r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom;
      }),
    };
  }))).toEqual(expected);
  expect(await page.evaluate(() => globalThis.errors)).toEqual([]);
  return expected;
}

for (const items of [13, 103]) {
  test(`mixed heights and large label changes match real flex layouts for ${items} items`, async ({ page }) => {
    await page.goto(`/stress?items=${items}`);
    await expect(page.locator(".chip")).toHaveCount(items * stressCases.length);
    const results = [];
    const growing = [];
    for (const width of [480, 291, 210, 110, 68, 32, 185, 315, 479, 816, 1000, 291]) {
      await page.getByLabel("Max width").fill(String(width));
      const examples = await checkExamples(page, items);
      growing.push(examples[0].label);
      results.push(...examples);
    }
    expect(growing.some((label) => /^Show \d+ more$/.test(label))).toBe(true);
    expect(growing.some((label) => label.startsWith(items === 13 ? "+" : "Show all"))).toBe(true);
    expect(results.some(({ ids, label }) => !ids.length && label)).toBe(true);
    if (items === 13) expect(results.some(({ ids }) => ids.length === items)).toBe(true);
    expect(results.some(({ ids, label }) => ids.length < items && !label)).toBe(true);
    expect(results.some(({ label }) => label.startsWith("Show all"))).toBe(true);
  });
}

test("manual sliders keep each example mounted and save the settings", async ({ page }) => {
  await page.goto("/stress?layout=mixed&lists=1&items=46&width=449");
  const slider = (name) => page.getByRole("slider", { name, exact: true });
  const width = slider("Max width");
  const chip = await page.locator(".chip").first().elementHandle();
  await expect(page.locator(".stress-cases h2")).toHaveText(stressCases.map((layout) => layout.title));
  await expect(page.locator(".truncated-rows")).toHaveCount(6);
  await expect(width).toHaveValue("449");
  await slider("Items").fill("13");
  await expect(page.locator(".chip")).toHaveCount(78);
  const track = await width.boundingBox();
  const y = track.y + track.height / 2;
  await page.mouse.move(track.x + track.width * 0.45, y);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width * 0.2, y, { steps: 5 });
  const dragged = Number(await width.inputValue());
  expect(dragged).toBeLessThan(300);
  await expect(page.locator(".preview").first()).toHaveCSS("width", dragged + "px");
  await page.mouse.up();

  const oversized = page.locator("section").filter({ hasText: "Oversized first item" });
  await width.fill("479");
  await expect(oversized.locator(".chip:visible")).toHaveCount(0);
  await expect(oversized.locator(".count:visible")).toHaveText("+13");
  await width.press("ArrowRight");
  await expect(width).toHaveAttribute("aria-valuetext", "480px");
  await expect(oversized.locator(".chip").first()).toBeVisible();
  await slider("Debounce").fill("200");
  expect(await chip.evaluate((el) => el.isConnected)).toBe(true);
  await expect(page).toHaveURL(/stress\?items=13&debounce=200&width=480$/);
  await page.reload();
  await expect(width).toHaveValue("480");
  await expect(slider("Debounce")).toHaveValue("200");
  await checkExamples(page, 13);
});

test("a pending debounce clips old rows and oversized chips until the new fit", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  await page.setViewportSize({ width: 1200, height: 1600 });
  await page.goto("/stress?items=13&debounce=2197&width=626");
  const lists = page.locator(".preview > .truncated-rows");
  await expect(lists).toHaveCount(6);
  const heights = () => lists.evaluateAll((boxes) => boxes.map((box) => box.getBoundingClientRect().height));
  const fitted = await heights();
  await page.clock.pauseAt(new Date("2026-01-01T12:01:00Z"));

  await page.getByLabel("Max width").fill("160");
  await waitForResize(lists.first());
  await page.clock.runFor(1000);
  // The original chips are still laid out. Hit-test outside each box to check
  // what a user actually sees, including the 480px chip in the 160px list.
  expect(await heights()).toEqual(fitted);
  expect(await lists.nth(2).evaluate((box) => box.firstElementChild.getBoundingClientRect().width)).toBe(480);
  const leaks = await lists.evaluateAll((boxes) => boxes.filter((box) => {
    const { left, right, top, bottom } = box.getBoundingClientRect();
    const hit = (x, y) => box.contains(box.ownerDocument.elementFromPoint(x, y));
    return hit(right + 10, top + 10) || hit(left + 10, bottom + 10);
  }).map((box) => box.closest("section").querySelector("h2").textContent));
  expect(leaks).toEqual([]);

  await page.clock.runFor(1200);
  await checkExamples(page, 13);
  await expect(lists.nth(2)).toHaveCSS("height", "32px");
});

test("max width caps each example without forcing a narrow page to scroll sideways", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/stress?width=1000&items=103");
  await expect(page.locator(".chip")).toHaveCount(618);
  await checkExamples(page, 103);
  expect(await page.locator("html").evaluate((el) => el.scrollWidth)).toBe(375);
  const width = page.getByRole("slider", { name: "Max width" });
  await width.fill("210");
  await checkExamples(page, 103);
  expect(await page.locator(".preview").evaluateAll((boxes) => boxes.every((box) => box.clientWidth === 210))).toBe(true);
});

// A normal animation frame callback runs before layout. Resize a separate marker
// each frame so our observer samples after the library's observer and before paint.
async function watchFrames(page) {
  await page.evaluate((limits) => {
    const doc = globalThis.document;
    const boxes = [...doc.querySelectorAll(".preview > .truncated-rows")];
    const marker = doc.body.appendChild(doc.createElement("div"));
    marker.style.cssText = "position:fixed;top:0;left:0;height:0;visibility:hidden";
    const widths = new Set();
    let failure;
    const observer = new globalThis.ResizeObserver(() => {
      widths.add(boxes[0].clientWidth);
      for (const [i, box] of boxes.entries()) {
        const bounds = box.getBoundingClientRect();
        const visible = [...box.children].filter((el) => el.getClientRects().length);
        const rects = visible.map((el) => el.getBoundingClientRect());
        const rows = new Set(rects.map((r) => r.top)).size;
        const outside = rects.some((r) => r.left < bounds.left || r.right > bounds.right || r.bottom > bounds.bottom);
        const label = visible.includes(box.lastElementChild) ? box.lastElementChild.innerText : "";
        const hidden = box.childElementCount - visible.length;
        if (outside || rows > limits[i] || (label && Number(label.match(/\d+/)?.[0]) !== hidden)) {
          failure ??= { example: i, width: bounds.width, rows, outside, label, hidden };
        }
      }
    });
    observer.observe(marker);
    let frame;
    function tick() {
      marker.style.width = marker.style.width === "1px" ? "2px" : "1px";
      frame = globalThis.requestAnimationFrame(tick);
    }
    tick();
    globalThis.stopWatching = () => {
      globalThis.cancelAnimationFrame(frame);
      observer.disconnect();
      marker.remove();
      return { widths: widths.size, failure };
    };
  }, stressCases.map(({ maxRows }) => maxRows ?? Infinity));
}

test("a live drag keeps the label and chips together before every paint", async ({ page }) => {
  await page.goto("/stress?items=46&width=385");
  await expect(page.locator(".chip")).toHaveCount(276);
  const track = await page.getByRole("slider", { name: "Max width" }).boundingBox();
  await watchFrames(page);
  const y = track.y + track.height / 2;
  await page.mouse.move(track.x + track.width * 0.385, y);
  await page.mouse.down();
  for (const fraction of [0.18, 0.55, 0.34]) {
    await page.mouse.move(track.x + track.width * fraction, y, { steps: 18 });
  }
  await page.mouse.up();
  const { widths, failure } = await page.evaluate(() => globalThis.stopWatching());
  expect(widths).toBeGreaterThan(10);
  expect(failure).toBeUndefined();
  await checkExamples(page, 46);
});

test("the stress page stays within its limits throughout a 3,000-chip sweep", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Stress test" }).click();
  await page.getByRole("slider", { name: "Items" }).fill("500");
  await expect(page.locator(".chip")).toHaveCount(3000);
  await watchFrames(page);
  const run = page.getByRole("button", { name: "Run resize test" });
  await run.click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Max width" })).toBeDisabled();
  await expect(run).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("slider", { name: "Max width" })).toBeEnabled();
  await expect(page.getByLabel("Max width")).toHaveValue("816");
  const { widths, failure } = await page.evaluate(() => globalThis.stopWatching());
  expect(widths).toBeGreaterThan(10);
  expect(failure).toBeUndefined();
  await checkExamples(page, 500);
});
