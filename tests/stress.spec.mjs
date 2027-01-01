import { expect, test } from "@playwright/test";
import { stressCases } from "../packages/sandbox/src/stressCases.ts";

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
  await expect(oversized.locator(".count")).toHaveText("+13");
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

test("the stress page finishes a resize sweep and settles", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Stress test" }).click();
  await page.getByRole("slider", { name: "Items" }).fill("500");
  await expect(page.locator(".chip")).toHaveCount(3000);
  const run = page.getByRole("button", { name: "Run resize test" });
  await run.click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Max width" })).toBeDisabled();
  await expect(run).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("slider", { name: "Max width" })).toBeEnabled();
  await expect(page.getByLabel("Max width")).toHaveValue("816");
  await checkExamples(page, 500);
});
