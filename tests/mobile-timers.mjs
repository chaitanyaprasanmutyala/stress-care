import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    const time = Date.now;
    window.skip = window.bells = window.loops = 0;
    Date.now = () => time() + window.skip;
    for (const [type, method, key, count] of [
      [OscillatorNode, "start", "bells", 1],
      [AudioBufferSourceNode, "start", "loops", 1],
      [AudioBufferSourceNode, "stop", "loops", -1],
    ]) {
      const old = type.prototype[method];
      type.prototype[method] = function (...args) {
        window[key] += count;
        return old.apply(this, args);
      };
    }
  });
  const jump = async (seconds) => {
    await p.evaluate((s) => (window.skip += s * 1000), seconds);
    await p.waitForTimeout(420);
  };
  const button = (name) =>
    p.getByRole("button", { name, exact: typeof name === "string" });
  const tap = async (name) => {
    const b = button(name).first();
    await b.waitFor();
    await p.waitForTimeout(270);
    const rect = await b.boundingBox();
    if (!(await b.evaluate((el) => !!el.closest("dialog,header,.bottom")))) {
      assert(
        rect.y >= -1 && rect.y + rect.height <= 676,
        name + " outside mobile workspace: " + JSON.stringify(rect),
      );
    }
    await b.tap();
  };
  const audio = async (bells, loops) =>
    assert.deepEqual(await p.evaluate(() => [window.bells, window.loops]), [
      bells,
      loops,
    ]);
  await p.goto(process.env.URL || "http://localhost:3000");
  await tap("Start my break");
  await tap("Music");
  await tap("Continue");
  await tap("Skip check-in");
  await tap("Play Music");
  await jump(5);
  await audio(0, 1);
  await tap("Pause Music");
  const clock = p.locator(".digits");
  const frozen = await clock.textContent();
  assert.match(frozen, /^04:5/);
  await jump(12);
  assert.equal(await clock.textContent(), frozen);
  await tap("Resume");
  await tap("Journal");
  await tap("Quick tools");
  await tap("Pause Music");
  await tap("Resume Music");
  await tap("Close");
  await jump(301);
  await audio(3, 0);
  await p.getByText("Your break is complete.", { exact: true }).waitFor();
  await tap("Dismiss");
  await tap("Quick tools");
  await tap("Ambient Sounds");
  await tap("Play Rain");
  await jump(10);
  const beforeSwitch = await clock.textContent();
  await tap("Play Ocean");
  const afterSwitch = await clock.textContent();
  assert(afterSwitch <= beforeSwitch && afterSwitch < "05:00");
  await jump(300);
  await audio(6, 0);
  await tap("Dismiss");
  await tap("Focus");
  await tap("Start");
  await jump(1501);
  await audio(9, 0);
  await tap("Dismiss");
  await tap("Quick tools");
  await tap(/^Start a 1-minute reset/);
  await tap("Timer sound: Soft chime");
  await p.getByLabel("Finish sound").selectOption("Silent");
  await tap("Done");
  await jump(61);
  await audio(9, 0);
  await p.getByText("Reset complete.", { exact: true }).waitFor();
  await tap("Dismiss");
  await tap("Open menu");
  await tap("Daily Mood Journal");
  await tap("Calm");
  await tap("Save entry");
  await tap("History");
  await tap("Edit entry");
  await tap("Save changes");
  assert.deepEqual(errors, []);
  console.log(
    "Mobile controls, music, ambient sounds, focus completion, silent mode and journal passed.",
  );
} finally {
  await browser.close();
}
