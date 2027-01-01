import { expect, test } from "@playwright/test";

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

test("resizing table cells respects both directions and both limits without observer errors", async ({ page }) => {
  await page.goto("/stress?lists=8&items=6");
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
  await page.goto("/stress?lists=2&items=1000");
  await page.getByLabel("Table width").fill("130");
  await checkTable(page, 2, 1000, 1, 1);
  await page.getByLabel("Table width").fill("2000");
  await checkTable(page, 2, 1000, 27, 27);
});

test("the stress page finishes a resize sweep and settles", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Stress test" }).click();
  await expect(page.locator(".chip")).toHaveCount(3000);
  const run = page.getByRole("button", { name: "Run resize test" });
  await run.click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await expect(run).toBeVisible({ timeout: 20000 });
  await expect(page.getByLabel("Table width")).toHaveValue("816");
  await checkTable(page, 30, 100, 10, 21);
});
