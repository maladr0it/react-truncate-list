// Wait for native ResizeObserver delivery before advancing Playwright's frame clock.
export function waitForResize(target) {
  return target.evaluate(
    (element) =>
      new Promise((resolve) => {
        const observer = new globalThis.ResizeObserver(() => {
          observer.disconnect();
          resolve();
        });
        observer.observe(element);
      }),
  );
}
