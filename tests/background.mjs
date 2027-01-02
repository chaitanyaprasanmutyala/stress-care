import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
    permissions: ["notifications"],
  });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.tracks = [];
    window.fallbacks = 0;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.tracks.push(this);
      this.addEventListener("ended", () => (window.finishedAudio = true));
      if (window.denyPlay)
        return Promise.reject(new Error("Media disabled for test"));
      return play.call(this);
    };
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.fallbacks++;
      return start.apply(this, args);
    };
    const interval = window.setInterval;
    window.setInterval = (fn, ms, ...args) =>
      interval(() => {
        if (!window.freeze) fn(...args);
      }, ms);
    const now = Date.now;
    window.advance = 0;
    Date.now = () => now() + window.advance;
  });
  const click = async (name) => {
    const b = p.getByRole("button", { name, exact: true });
    await b.waitFor();
    await b.press("Enter");
  };
  const waitAudio = async () =>
    p.waitForFunction(() => window.tracks.at(-1)?.currentTime > 0.05);
  await p.goto((process.env.URL || "http://localhost:3000/") + "#reset");
  await click("Timer sound: Soft chime");
  const toggle = p.getByRole("switch", { name: "Timer notifications" });
  await toggle.click();
  await p.waitForFunction(
    () => localStorage.getItem("stresscare.timer-notifications") === "true",
  );
  await click("Done");
  await click("Start");
  await waitAudio();
  await p.waitForTimeout(500);
  await click("Pause");
  assert(
    await p.evaluate(
      () =>
        window.tracks.at(-1).paused &&
        !window.tracks.at(-1).hasAttribute("src"),
    ),
  );
  await click("Resume");
  await waitAudio();
  await click("Reset timer");
  assert(
    await p.evaluate(() =>
      window.tracks.every((t) => t.paused && !t.hasAttribute("src")),
    ),
  );
  await click("Start");
  await waitAudio();
  await p.evaluate(async () => {
    const t = window.tracks.at(-1);
    const wav = new Uint8Array(await (await fetch(t.src)).arrayBuffer());
    if (
      Math.abs(t.duration - 62) > 0.2 ||
      wav[44000] !== 128 ||
      !wav.slice(44 + 60 * 12000).some((x) => x > 145)
    )
      throw Error("No audible finish");
    // Simulate a throttled tab. Native media runs on its own timeline.
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    window.freeze = true;
  });
  await p.waitForFunction(() => window.finishedAudio, undefined, {
    timeout: 80000,
    polling: 500,
  });
  console.log("Media finished while UI ticks were paused.");
  assert.equal(await p.evaluate(() => window.fallbacks), 0);
  await p.evaluate(() => {
    window.freeze = false;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.getByText("Reset complete.", { exact: true }).waitFor();
  await p.waitForFunction(
    async () =>
      (await (await navigator.serviceWorker.ready).getNotifications()).length >
      0,
  );
  assert.equal(await p.evaluate(() => window.fallbacks), 0);
  await p.evaluate(() => {
    delete document.hidden;
    window.denyPlay = true;
  });
  await click("Start again");
  await p.getByText(/Background playback stopped/).waitFor();
  await p.evaluate(() => (window.advance += 61000));
  await p.waitForFunction(() => window.fallbacks === 3);
  assert.deepEqual(errors, []);
  console.log(
    "Native one-minute bell with suspended UI ticks, notification, cancellation and Web Audio fallback passed.",
  );
} finally {
  await browser.close();
}
