import { expect, test } from "@playwright/test";
import { mixedCases } from "../packages/sandbox/src/stressCases.ts";
import { waitForResize } from "./resize.mjs";

// ResizeObserver errors arrive on window, even when Playwright sees no pageerror.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    globalThis.errors = [];
    globalThis.addEventListener("error", (event) => globalThis.errors.push(event.message));
  });
});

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
            box.querySelector(".count")?.textContent ?? "",
            inside,
          ];
        }),
      ),
    )
    .toEqual(expected);
  expect(await page.evaluate(() => globalThis.errors)).toEqual([]);
}

// Ask the browser to wrap each possible prefix with its own label. The reference
// list has no truncation logic, no hidden chips and no clipped height.
async function checkMixedTable(page, items) {
  const boxes = page.locator("td > .truncated-rows");
  const cases = mixedCases.map(({ label, ...layout }) => ({
    ...layout,
    labels: Array.from({ length: items + 1 }, (_, n) => label(n)),
  }));
  const expected = await boxes.evaluateAll((lists, cases) => lists.map((list, i) => {
    const { maxRows, maxHeight, labelHeight, labels } = cases[Math.floor(i / 2) % cases.length];
    const probe = list.cloneNode(false);
    Object.assign(probe.style, {
      position: "fixed", top: "0", left: "-5000px", visibility: "hidden",
      width: list.getBoundingClientRect().width + "px", maxHeight: "none",
    });
    list.after(probe);
    const chips = list.querySelectorAll(".chip");
    const control = list.lastElementChild.cloneNode(false);
    control.removeAttribute("data-row-overflow");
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
    await page.goto(`/stress?lists=8&items=${items}`);
    await expect(page.locator(".mixed .chip")).toHaveCount(items * 8);
    const results = [];
    for (const width of [480, 291, 210, 110, 68, 44, 185, 315, 816, 1500, 291]) {
      await page.getByLabel("Table width").fill(String(width));
      results.push(...await checkMixedTable(page, items));
    }
    expect(results.some(({ ids, label }) => !ids.length && label)).toBe(true);
    if (items === 13) expect(results.some(({ ids }) => ids.length === items)).toBe(true);
    expect(results.some(({ ids, label }) => ids.length < items && !label)).toBe(true);
    expect(results.some(({ label }) => label.startsWith("Show all"))).toBe(true);
    expect(results.some(({ label }) => /^Show \d+ more$/.test(label))).toBe(true);
    expect(results.some(({ label }) => label.startsWith("+"))).toBe(true);
  });
}

test("manual sliders update the mounted table and preserve the case on reload", async ({ page }) => {
  await page.goto("/stress?lists=2&items=13");
  const slider = (name) => page.getByRole("slider", { name, exact: true });
  const width = slider("Table width");
  const chip = await page.locator(".chip").first().elementHandle();
  await slider("Lists").fill("4");
  await slider("Items per list").fill("6");
  await expect(page.locator("output")).toHaveText("24 items");
  await expect(page.locator(".mixed .chip")).toHaveCount(24);
  await page.getByRole("combobox", { name: "Layout" }).selectOption("uniform");
  const track = await width.boundingBox();
  const y = track.y + track.height / 2;
  await page.mouse.move(track.x + track.width * 0.21, y);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width * 0.1, y, { steps: 5 });
  const dragged = Number(await width.inputValue());
  expect(dragged).toBeLessThan(300);
  await expect(page.locator("table")).toHaveCSS("width", dragged + "px");
  await page.mouse.up();
  await width.fill("130");
  await width.press("ArrowRight");
  await expect(width).toHaveAttribute("aria-valuetext", "131px");
  await checkTable(page, 4, 6, 1, 2);
  await slider("Debounce").fill("200");
  await expect(slider("Debounce")).toHaveAttribute("aria-valuetext", "200 ms");
  expect(await chip.evaluate((el) => el.isConnected)).toBe(true);
  await expect(page).toHaveURL(/layout=uniform&lists=4&items=6&debounce=200&width=131$/);
  await page.reload();
  await expect(width).toHaveValue("131");
  await expect(slider("Debounce")).toHaveValue("200");
  await checkTable(page, 4, 6, 1, 2);
});

test("resizing table cells respects both directions and both limits without observer errors", async ({ page }) => {
  await page.goto("/stress?layout=uniform&lists=8&items=6");
  await expect(page.locator("td[dir=rtl] > ul > li.chip")).toHaveCount(24);
  await expect(page.locator("td[dir=ltr] > div > span.chip")).toHaveCount(24);
  const input = page.getByLabel("Table width");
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
    await input.fill(String(width));
    await checkTable(page, 8, 6, oneRow, twoRows);
  }
});

test("a long list reveals multiple batches after widening", async ({ page }) => {
  await page.goto("/stress?layout=uniform&lists=2&items=1000");
  await page.getByLabel("Table width").fill("130");
  await checkTable(page, 2, 1000, 1, 1);
  await page.getByLabel("Table width").fill("2000");
  await checkTable(page, 2, 1000, 27, 27);
});

test("debounced cells wait for the last resize and update independently", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  await page.goto("/stress?layout=uniform&lists=8&items=5&debounce=200");
  await checkTable(page, 8, 5, 5, 5);
  await page.clock.pauseAt(new Date("2026-01-01T12:01:00Z"));

  const width = page.getByLabel("Table width");
  const resize = async (value) => {
    await width.fill(String(value));
    await waitForResize(page.locator("table"));
    await page.clock.runFor(125);
  };
  await resize(320);
  await resize(130);
  // The first deadline has passed, but the second resize reset every timer.
  await expect(page.locator(".count")).toHaveCount(0);
  await page.clock.runFor(125);
  await checkTable(page, 8, 5, 1, 2);

  // A responsive label changes size during a drag that returns to its starting width.
  // The callback must still run a fresh fit after the final debounce interval.
  await resize(320);
  await page.addStyleTag({ content: ".chip { width: 36px !important }" });
  await resize(130);
  await expect(page.locator(".count")).toHaveCount(8);
  await page.clock.runFor(125);
  await checkTable(page, 8, 5, 1, 5);
});

test("the stress page finishes a resize sweep and settles", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Stress test" }).click();
  await expect(page.locator(".chip")).toHaveCount(3000);
  const run = page.getByRole("button", { name: "Run resize test" });
  await run.click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Table width" })).toBeDisabled();
  await expect(run).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("slider", { name: "Table width" })).toBeEnabled();
  await expect(page.getByLabel("Table width")).toHaveValue("816");
  await checkMixedTable(page, 100);
});
