import { expect, test } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TruncatedList } from "react-truncate-list";

test("the CommonJS entry renders all items and hides truncators before hydration", () => {
  const html = renderToStaticMarkup(
    createElement(TruncatedList, { renderTruncator: ({ hiddenItemsCount }) => "+" + hiddenItemsCount }, "A", "B"),
  );
  expect(html).toContain('<li hidden="">+2</li><li>A</li><li hidden="">+1</li><li>B</li><li hidden="">+0</li>');
});

for (const example of ["Default", "Right to left"]) {
  test(`${example} updates the hidden count as the list shrinks and grows`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: example }).click();
    const list = page.getByRole("list");
    const width = page.getByRole("slider", { name: "List width" });
    const cities = list.locator(".city:visible");
    const initial = await cities.count();
    await expect(list).toHaveCSS("direction", example === "Default" ? "ltr" : "rtl");
    await expect(list.getByText(`+${18 - initial}`, { exact: true })).toBeVisible();

    await width.press("Home");
    await expect.poll(() => cities.count()).toBeLessThan(initial);
    const visible = await cities.count();
    expect(visible).toBeGreaterThan(0);
    await expect(list.getByText(`+${18 - visible}`, { exact: true })).toBeVisible();
    expect(await list.evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );

    await width.press("End");
    await page.getByRole("slider", { name: "Max rows" }).press("End");
    await expect(cities).toHaveCount(18);
    await expect(list.locator(".more:visible")).toHaveCount(0);
  });
}

test("adding and removing children handles an empty list and a single item", async ({ page }) => {
  await page.goto("/");
  const items = page.getByRole("slider", { name: "Items" });
  const list = page.getByRole("list");
  await expect(page.getByRole("slider", { name: "Max rows" })).toHaveValue("2");
  await items.press("Home");
  await expect(page.getByRole("listitem")).toHaveCount(0);
  await items.press("ArrowRight");
  await expect(page.getByRole("listitem")).toHaveText(["Tokyo"]);
  await expect(list).toHaveCSS("height", "32px");
  await items.press("ArrowRight");
  await expect(page.getByRole("listitem")).toHaveText(["Tokyo", "Lisbon"]);
  await expect(list).toHaveCSS("height", "32px");
  await items.press("End");
  await expect(page.getByRole("listitem").last()).toHaveText(/^\+\d+$/);
});

test("raising Max rows reveals hidden cities without a width change", async ({ page }) => {
  await page.goto("/");
  const rows = page.getByRole("slider", { name: "Max rows" });
  const list = page.getByRole("list");
  const cities = list.locator(".city:visible");
  await rows.press("Home");
  await expect(list).toHaveCSS("height", "32px");
  await expect.poll(() => list.evaluate((el) => el.scrollHeight)).toBe(32);
  const oneRow = await cities.count();
  await rows.press("ArrowRight");
  await expect(list).toHaveCSS("height", "72px");
  await expect.poll(() => cities.count()).toBeGreaterThan(oneRow);
});

test("only the truncator fits, then nothing fits", async ({ page }) => {
  await page.goto("/");
  const list = page.getByRole("list");
  const items = page.getByRole("listitem");
  await page.getByRole("slider", { name: "Max rows" }).press("Home");
  await list.evaluate((el) => {
    el.style.width = "64px";
  });
  await expect(items).toHaveText(["+18"]);
  await list.evaluate((el) => {
    el.style.width = "1px";
  });
  await expect(items).toHaveCount(0);
  await list.evaluate((el) => {
    el.style.width = "";
  });
  await expect(items.first()).toHaveText("Tokyo");
});

test("an interactive truncator expands and collapses the list", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Expandable" }).click();
  const more = page.getByRole("button", { name: /\d+ more/ });
  await more.click();
  await expect(page.locator(".city:visible")).toHaveCount(18);
  await page.getByRole("button", { name: "Show less" }).click();
  await expect(more).toBeVisible();
});

test("onResize can defer truncation until the debounce expires", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Debounced" }).click();
  const cities = page.locator(".city:visible");
  const initial = await cities.count();
  await page.getByRole("slider", { name: "List width" }).press("Home");
  await expect(cities).toHaveCount(initial);
  await expect.poll(() => cities.count()).toBeLessThan(initial);
});
