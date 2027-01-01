import { expect, test } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TruncatedRows } from "react-truncate-list";
import { waitForResize } from "./resize.mjs";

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
  expect(html).toMatch(/class="truncated-rows__control" hidden/);
});

test("empty and short lists use only the height they need", async ({ page }) => {
  await page.goto("/");
  const items = page.getByRole("slider", { name: "Items", exact: true });
  const list = page.locator(".list");
  await expect(page.getByLabel("Max rows")).toHaveValue("2");
  await items.fill("0");
  await expect(list).toHaveCSS("height", "0px");
  await items.fill("1");
  await expect(list.locator(".city:visible")).toHaveText(["Tokyo"]);
  await expect(list).toHaveCSS("height", "32px");
  await expect(list.getByRole("button")).toHaveCount(0);
});

test("maxRows and CSS max-height work separately and together", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".city, .list button {width: 100px}" });
  const list = page.locator(".list");
  const rows = page.getByLabel("Max rows");
  const height = page.getByRole("slider", { name: "Max height", exact: true });
  await expect(height).toHaveAttribute("aria-valuetext", "None");
  // Four 100px items with three 8px gaps exactly fill a row.
  await page.getByLabel("Width").fill("424");
  await expect(list.locator(".city:visible")).toHaveCount(7);
  await expect(list.getByRole("button")).toHaveText("+11 more");
  await height.fill("71");
  await expect(height).toHaveAttribute("aria-valuetext", "71px");
  await expect(list.locator(".city:visible")).toHaveCount(3);
  await expect(list).toHaveCSS("height", "32px");
  await height.fill("112");
  await expect(list.locator(".city:visible")).toHaveCount(7);
  await rows.clear();
  await expect(list.locator(".city:visible")).toHaveCount(11);
  await height.fill("72");
  await expect(list.locator(".city:visible")).toHaveCount(7);
  await height.press("Home");
  await expect(height).toHaveAttribute("aria-valuetext", "None");
  await expect(list.locator(".city:visible")).toHaveCount(18);
  await expect(list.getByRole("button")).toHaveCount(0);
});

test("a media query can raise the CSS limit without changing the list width", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto("/");
  await page.addStyleTag({
    content: ".list { max-height: 2rem } @media (min-width: 900px) { .list { max-height: 4.5rem } }",
  });
  await page.getByLabel("Max rows").clear();
  const list = page.locator(".list");
  await expect(list).toHaveCSS("height", "32px");
  await page.setViewportSize({ width: 1000, height: 600 });
  await expect(list).toHaveCSS("height", "72px");
  await expect(list).toHaveCSS("width", "420px");
});

test("full-width items follow the height of a dashboard panel", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({
    content: `
      .preview { container-type: size; height: 112px }
      .list { height: 100%; max-height: 100cqh }
      .city { width: 100% }
    `,
  });
  await page.getByLabel("Max rows").clear();
  const list = page.locator(".list");
  const panel = page.locator(".preview").filter({ has: list });
  for (const [height, visible] of [
    [112, 2],
    [192, 4],
    [72, 1],
    [32, 0],
  ]) {
    await panel.evaluate((el, h) => {
      el.style.height = h + "px";
    }, height);
    await expect(list.locator(".city:visible")).toHaveCount(visible);
    await expect(list.getByRole("button")).toHaveText(`+${18 - visible} more`);
    expect(await list.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  }
});

test("only the control fits, then neither fits and the list recovers", async ({ page }) => {
  await page.goto("/");
  const list = page.locator(".list");
  const width = page.getByLabel("Width");
  const height = page.getByLabel("Max height");
  await page.getByLabel("Max rows").fill("1");
  await width.fill("110");
  await expect(list.locator(".city:visible")).toHaveCount(0);
  await expect(list.getByRole("button")).toHaveText("+18 more");
  await height.fill("31");
  await expect(list.locator(":scope > :visible")).toHaveCount(0);
  await height.fill("0");
  await expect(list.getByRole("button")).toBeVisible();
  await width.fill("1");
  await expect(list.locator(":scope > :visible")).toHaveCount(0);
  await width.fill("420");
  await expect(list.getByText("Tokyo").first()).toBeVisible();
  await expect(list.getByRole("button")).toBeVisible();
});

test("a second row cannot make a clipped first chip visible", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".city { width: 70px } .list button { width: 58px; padding: 0; font-size: 9px }" });
  await page.getByLabel("Items").fill("11");
  await page.getByLabel("Width").fill("62");
  const list = page.locator(".list");
  await expect(list.getByRole("button")).toHaveText("+11 more");
  await expect(list.locator(".city:visible")).toHaveCount(0);
  await expect(list).toHaveCSS("height", "32px");
});

test("a container resize picks up new control dimensions", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".city { width: 100px } .list button { width: 110px }" });
  await page.getByLabel("Width").fill("440");
  await page.getByLabel("Max rows").fill("1");
  const list = page.locator(".list");
  const button = list.getByRole("button");
  await expect(button).toHaveText("+15 more");
  const wide = await page.addStyleTag({ content: ".list button { width: 180px }" });
  await list.evaluate((el) => { el.parentElement.style.width = "441px"; });
  await expect(button).toHaveText("+16 more");
  await expect(list).toHaveCSS("height", "32px");
  await wide.evaluate((style) => style.remove());
  await list.evaluate((el) => { el.parentElement.style.width = "440px"; });
  await expect(button).toHaveText("+15 more");
});

test("a taller control stays within the CSS height limit", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".city, .list button { width: 100px } .list button { height: 40px }" });
  await page.getByLabel("Width").fill("424");
  const height = page.getByLabel("Max height");
  await height.fill("72");
  const list = page.locator(".list");
  await expect(list.locator(".city:visible")).toHaveCount(3);
  await expect(list).toHaveCSS("height", "40px");
  await height.fill("80");
  await expect(list.locator(".city:visible")).toHaveCount(7);
  await expect(list).toHaveCSS("height", "80px");
});

test("caller-controlled expansion preserves focus and the original chips", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Max height").fill("72");
  const list = page.locator(".list");
  const control = list.getByRole("button");
  const last = list.locator(".city").last();
  await expect(last).toBeHidden();
  const chip = await last.elementHandle();
  const before = await control.innerText();
  await control.press("Enter");
  await expect(control).toHaveText("Show less");
  await expect(control).toBeFocused();
  await expect(list.locator(".city:visible")).toHaveCount(18);
  expect(await chip.isVisible()).toBe(true);
  await control.press("Space");
  await expect(control).toHaveText(before);
  await expect(control).toBeFocused();
  await expect(last).toBeHidden();
  expect(await chip.evaluate((el) => el.isConnected)).toBe(true);
});

test("the width slider updates the toggle immediately and debounces the second list", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  await page.goto("/");
  await page.addStyleTag({ content: ".city, .list button, .more { width: 100px }" });
  await page.getByLabel("Items").fill("12");
  const toggle = page.locator(".list").getByRole("button");
  const delayed = page.locator(".debounced .more:visible");
  await expect(toggle).toHaveText("+7 more");
  await expect(delayed).toHaveText("+7 more");
  await page.clock.pauseAt(new Date("2026-01-01T12:01:00Z"));

  const resize = async (width) => {
    await page.getByRole("slider", { name: "Max width", exact: true }).fill(width);
    await waitForResize(page.locator(".debounced"));
    await page.clock.runFor(180);
  };
  await resize("216");
  await expect(toggle).toHaveText("+9 more");
  await resize("110");
  await expect(toggle).toHaveText("+11 more");
  await expect(delayed).toHaveText("+7 more");
  await page.clock.runFor(180);
  await expect(delayed).toHaveText("+11 more");
  await toggle.click();
  await expect(toggle).toHaveText("Show less");
  await expect(delayed).toHaveText("+11 more");
});

test("row positions stay relative to a vertically centered list", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: ".preview { display: grid; align-items: center; height: 500px }" });
  await page.getByLabel("Items").fill("120");
  await page.getByLabel("Width").fill("900");
  await expect(page.locator(".list")).toHaveCSS("height", "72px");
  await expect(page.locator(".list > span.city")).toHaveCount(120);
  await expect(page.locator(".list > *")).toHaveCount(121);
});
