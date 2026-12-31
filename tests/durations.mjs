import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => p.getByRole("button", { name, exact: true });
  const click = async (name) => button(name).tap();
  await p.goto(process.env.URL || "http://localhost:3000");
  await click("Start my break");
  await click("Surprise me");
  await click("Skip check-in");
  await p.waitForSelector(".page3");
  for (const [route, minutes] of [
    ["your-break", 1],
    ["reset", 60],
    ["tools", 17],
    ["focus", 23],
  ]) {
    await p.evaluate((route) => (location.hash = route), route);
    await p.waitForFunction(
      (route) =>
        document.querySelector("main").classList.contains("page" + route),
      { "your-break": 3, reset: 8, tools: 7, focus: 5 }[route],
    );
    await click("Edit duration");
    const field = p.getByLabel("Custom minutes");
    for (const invalid of ["0", "61", "1.5"]) {
      await field.fill(invalid);
      assert.equal(await field.evaluate((e) => e.validity.valid), false);
    }
    await field.fill(String(minutes));
    await click("Set duration");
    const expected = String(minutes).padStart(2, "0") + ":00";
    assert.equal(await p.locator(".digits").textContent(), expected);
    await click("Start");
    await p.waitForFunction(
      (val) => document.querySelector(".digits").textContent !== val,
      expected,
    );
    const info = await p
      .locator(".old-digit")
      .first()
      .evaluate((el) =>
        ["::before", "::after"].map(
          (ps) => getComputedStyle(el, ps).animationName,
        ),
      );
    assert.deepEqual(info, ["fold-down", "lower-change"]);
    await click("Pause");
    await click("Reset timer");
    assert.equal(await p.locator(".digits").textContent(), expected);
    console.log(route, expected, "OK");
  }
  await p.emulateMedia({ reducedMotion: "reduce" });
  await click("Start");
  await p.waitForFunction(
    () => document.querySelector(".digits").textContent !== "23:00",
  );
  assert.equal(
    await p
      .locator(".old-digit")
      .first()
      .evaluate((el) => getComputedStyle(el).display),
    "none",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
