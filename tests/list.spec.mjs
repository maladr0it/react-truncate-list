import { expect, test } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TruncatedRows } from "react-truncate-list";

test("TruncatedRows requires a renderer even before measuring overflow", () => {
  expect(() => renderToStaticMarkup(createElement(TruncatedRows))).toThrow(/renderTruncator/);
});

test("the CommonJS entry renders all children without item wrappers before hydration", () => {
  const html = renderToStaticMarkup(
    createElement(
      TruncatedRows,
      { renderTruncator: () => createElement("button", null, "More") },
      createElement("span", null, "A"),
      createElement("span", null, "B"),
    ),
  );
  expect(html).toContain("<span>A</span><span>B</span>");
  expect(html).not.toContain("data-row-overflow");
  expect(html).not.toContain("<button");
});

for (const example of ["Compact button", "Right to left", "Text button"]) {
  test(`${example} counts the hidden cities and fits the requested rows`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: example }).click();
    const list = page.locator(".list");
    const width = page.getByRole("slider", { name: "List width" });
    const cities = list.locator(".city:visible");
    const control = list.getByRole("button");
    await expect(list).toHaveCSS("direction", example === "Right to left" ? "rtl" : "ltr");
    await expect(control).toBeVisible();
    const initial = await cities.count();
    await width.press("Home");
    await expect.poll(() => cities.count()).toBeLessThan(initial);
    const visible = await cities.count();
    expect(visible).toBeGreaterThan(0);
    const hidden = 18 - visible;
    await expect(control).toHaveText(example === "Text button" ? `${hidden} more ↓` : `+${hidden}`);
    await expect(list).toHaveCSS("height", "72px");
    expect(await list.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

    await width.press("End");
    await page.getByRole("slider", { name: "Max rows" }).press("End");
    await expect(cities).toHaveCount(18);
    await expect(control).toHaveCount(0);
  });
}

test("the default root has direct children and a single control", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("slider", { name: "Items" }).press("End");
  await expect(page.locator("div.list > span.city")).toHaveCount(120);
  await expect(page.locator(".list > *")).toHaveCount(121);
  await expect(page.locator(".list button")).toHaveCount(1);
  await expect(page.locator(".list li")).toHaveCount(0);
});

test("a long list reveals additional batches and fits the button exactly", async ({ page }) => {
  await page.goto("/");
  // Five 108px items and four 8px gaps fill a row.
  await page.addStyleTag({ content: ".list { width: 572px } .city, .list button { width: 108px }" });
  await page.getByRole("slider", { name: "Items" }).press("End");
  const rows = page.getByRole("slider", { name: "Max rows" });
  await rows.press("End");
  const list = page.locator(".list");
  await expect(list.locator(".city:visible")).toHaveCount(24);
  await expect(list.getByRole("button")).toHaveText("+96");
  await expect(list).toHaveCSS("height", "192px");
  await rows.press("Home");
  await expect(list.locator(".city:visible")).toHaveCount(4);
  await expect(list.getByRole("button")).toHaveText("+116");
});

test("measuring a custom control keeps two rows in a vertically centered parent", async ({ page }) => {
  await page.setViewportSize({ width: 743, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Text button" }).click();
  const list = page.locator(".list");
  await expect(list.getByRole("button")).toBeVisible();
  await expect(list).toHaveCSS("height", "72px");
});

test("resizing just the custom button makes room for it and reclaims that room", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({
    content: ".list { width: 440px } .city { width: 100px } .list button.custom { width: 110px }",
  });
  await page.getByRole("slider", { name: "Max rows" }).press("Home");
  await page.getByRole("button", { name: "Text button" }).click();
  const list = page.locator(".list");
  const cities = list.locator(".city:visible");
  const button = list.getByRole("button");
  await expect(cities).toHaveCount(3);
  await expect(button).toHaveText("15 more ↓");
  const wide = await page.addStyleTag({ content: ".list button.custom { width: 180px }" });
  await expect(cities).toHaveCount(2);
  await expect(button).toHaveText("16 more ↓");
  await expect(list).toHaveCSS("height", "32px");
  await wide.evaluate((style) => style.remove());
  await expect(cities).toHaveCount(3);
  await expect(button).toHaveText("15 more ↓");
});

test("a semantic list uses caller-supplied list items", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "List markup" }).click();
  const list = page.getByRole("list");
  await expect(list.locator(":scope > li.city")).toHaveCount(18);
  await expect(list.locator(":scope > li > button")).toHaveCount(1);
  await expect(list.locator("li li")).toHaveCount(0);
});

test("empty and single-row content only take the height they need", async ({ page }) => {
  await page.goto("/");
  const items = page.getByRole("slider", { name: "Items" });
  const list = page.locator(".list");
  await expect(page.getByRole("slider", { name: "Max rows" })).toHaveValue("2");
  await items.press("Home");
  await expect(list).toHaveCSS("height", "0px");
  await items.press("ArrowRight");
  await expect(list.locator(".city:visible")).toHaveText(["Tokyo"]);
  await expect(list).toHaveCSS("height", "32px");
  await items.press("ArrowRight");
  await expect(list.locator(".city:visible")).toHaveText(["Tokyo", "Lisbon"]);
  await expect(list).toHaveCSS("height", "32px");
  await expect(list.getByRole("button")).toHaveCount(0);
});

test("raising Max rows reveals hidden cities without a width change", async ({ page }) => {
  await page.goto("/");
  const rows = page.getByRole("slider", { name: "Max rows" });
  const list = page.locator(".list");
  const cities = list.locator(".city:visible");
  await rows.press("Home");
  await expect(list).toHaveCSS("height", "32px");
  const oneRow = await cities.count();
  await rows.press("ArrowRight");
  await expect(list).toHaveCSS("height", "72px");
  await expect.poll(() => cities.count()).toBeGreaterThan(oneRow);
});

test("only the truncator fits, then nothing fits and the list recovers", async ({ page }) => {
  await page.goto("/");
  const list = page.locator(".list");
  await page.getByRole("slider", { name: "Max rows" }).press("Home");
  const resize = (width) =>
    list.evaluate((el, value) => {
      el.style.width = value;
    }, width);
  await resize("64px");
  await expect(list.locator(".city:visible")).toHaveCount(0);
  await expect(list.getByRole("button")).toHaveText("+18");
  await resize("1px");
  await expect(list.locator(":scope > :visible")).toHaveCount(0);
  await resize("");
  await expect(list.getByText("Tokyo")).toBeVisible();
  await expect(list.getByRole("button")).toBeVisible();
});

for (const example of ["Compact button", "Text button"]) {
  test(`${example} expands and collapses without replacing chips or losing focus`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: example }).click();
    const list = page.locator(".list");
    const control = list.getByRole("button");
    const last = list.locator(".city").last();
    await expect(last).toBeHidden();
    const chip = await last.elementHandle();
    const before = await control.innerText();
    await control.press("Enter");
    await expect(control).toHaveAttribute("aria-expanded", "true");
    await expect(control).toHaveText(example === "Text button" ? "Show fewer ↑" : "Show less");
    await expect(control).toBeFocused();
    await expect(list.locator(".city:visible")).toHaveCount(18);
    expect(await chip.isVisible()).toBe(true);
    await control.press("Space");
    await expect(control).toHaveAttribute("aria-expanded", "false");
    await expect(control).toHaveText(before);
    await expect(control).toBeFocused();
    await expect(last).toBeHidden();
    expect(await chip.evaluate((el) => el.isConnected)).toBe(true);
  });
}

test("reset collapses the compact button even with unchanged sliders", async ({ page }) => {
  await page.goto("/");
  const control = page.locator(".list button");
  await control.click();
  await expect(control).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: /Reset/ }).click();
  await expect(control).toHaveAttribute("aria-expanded", "false");
});

test("expansion resets when the items all fit", async ({ page }) => {
  await page.goto("/");
  const control = page.locator(".list button");
  await control.click();
  await expect(control).toHaveAttribute("aria-expanded", "true");
  const items = page.getByRole("slider", { name: "Items" });
  await items.press("Home");
  await items.press("ArrowRight");
  await expect(control).toHaveCount(0);
  await items.press("End");
  await expect(control).toHaveAttribute("aria-expanded", "false");
});
