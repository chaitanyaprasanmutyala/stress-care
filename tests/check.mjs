import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  hasTouch: true,
});
const base = process.env.URL || "http://localhost:3000";
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
p.setDefaultTimeout(18000);
const btn = (name) =>
  p.getByRole("button", { name, exact: typeof name === "string" });
const click = (name) => btn(name).first().click();
const text = (t) =>
  p.getByText(t, { exact: true }).filter({ visible: true }).first().waitFor();
const get = (k) =>
  p.evaluate((k) => JSON.parse(localStorage.getItem("stresscare." + k)), k);
const go = async (name) => {
  await p.evaluate((hash) => (location.hash = hash), name);
  await p.waitForFunction(
    (name) => document.title.endsWith(name),
    {
      focus: "Focus Mode",
      summary: "Focus Summary",
      journal: "Daily Mood Journal",
      kit: "My Calm Kit",
      home: "Home",
      "your-break": "Your Break",
      tools: "Calm Tools",
      sounds: "Ambient Sounds",
    }[name],
  );
};
const next = async (n) => {
  await p.evaluate((t) => (window.adjust += t * 1000), n);
  await p.waitForTimeout(360);
};
fs.mkdirSync("test-results", { recursive: true });
try {
  await p.addInitScript(() => {
    window.adjust = 0;
    const raw = Date.now;
    Date.now = () => raw() + window.adjust;
    window.audible = 0;
    window.chimes = 0;
    const trigger = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.chimes++;
      return trigger.apply(this, args);
    };
    window.transitions = 0;
    const start = AudioBufferSourceNode.prototype.start,
      stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.audible++;
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      window.audible--;
      return stop.apply(this, args);
    };
    const vt = document.startViewTransition?.bind(document);
    if (vt)
      document.startViewTransition = (cb) => {
        window.transitions++;
        return vt(cb);
      };
  });
  await p.goto(base);
  await click("Start my break");
  for (const item of ["Music", "Reading", "Walking"]) await click(item);
  assert.equal(await p.locator(".choose").count(), 12);
  await click("Gratitude");
  await p.reload();
  await text("4 selected");
  await click("Gratitude");
  await text("3 selected");
  await click("Continue");
  await p.locator(".feeling").last().click();
  await click("Show my break");
  await text("Take a short walk");
  await click("Start");
  await next(7);
  await click("Home");
  await next(15);
  await click("My Breaks");
  await click("Pause");
  const paused = await p.locator(".digits").textContent();
  assert(paused.startsWith("04:3") || paused.startsWith("04:2"));
  await next(4);
  assert.equal(await p.locator(".digits").textContent(), paused);
  await click("Resume");
  await click("Reset timer");
  await text("Ready");
  assert.equal(await p.locator(".digits").textContent(), "05:00");
  await click("Yes");
  await click("No");
  await click(/^Add to Calm Kit/);
  await click("Show me something else");
  await text("Listen to calming music");
  await click("Start");
  await text("Playing");
  await click("Reset timer");
  await click("Change preferences");
  await click("Continue");
  await click("Skip check-in");
  await p.waitForSelector(".page3");
  console.log("Break flow, timer and preferences OK");
  await click("Mood Journal");
  await click("Calm");
  await p.locator("textarea").fill("Spring rain");
  await click("Save entry");
  await p.reload();
  await text("Spring rain");
  await click("Edit entry");
  await click("Okay");
  await click("Save changes");
  assert.equal((await get("journal"))[0].mood, 2);
  const hold = p.locator(".hold");
  await hold.click();
  assert.equal((await get("journal")).length, 1);
  await hold.focus();
  await p.keyboard.press("Enter");
  await click("Cancel");
  await hold.hover();
  await p.mouse.down();
  await p.waitForTimeout(1400);
  await p.mouse.up();
  await text("Your entries will appear here.");
  await click("Tense");
  await click("Save entry");
  await click("Delete All History");
  await click("Confirm");
  assert.equal((await get("journal")).length, 0);
  console.log("Journal OK");
  await click("Open menu");
  await click("One-Minute Reset");
  await click("Start");
  await text("Inhale slowly.");
  await next(5);
  await text("Exhale gently.");
  await click("Pause");
  await click("Resume");
  await next(58);
  await text("Well done");
  assert.equal(await p.evaluate(() => window.chimes), 3);
  await click("Reset timer");
  await click("Quick tools");
  await click("Breathing");
  await click("Start");
  await next(301);
  await text("Well done");
  assert.equal(await p.evaluate(() => window.chimes), 6);
  await click("Quick tools");
  await click("Worry Note");
  await p.locator("#note").fill("Unstored note");
  await text("13 / 1500");
  assert.equal(
    await p.evaluate(() => JSON.stringify(localStorage).includes("Unstored")),
    false,
  );
  await click("Clear");
  await p.locator("#note").fill("Transient");
  await p.reload();
  await p.waitForSelector("#note");
  assert.equal(await p.locator("#note").inputValue(), "");
  console.log("Breathing, reset and temporary note OK");
  await click("Quick tools");
  await click("Ambient Sounds");
  assert.equal(await p.evaluate(() => window.audible), 0);
  for (const name of ["Rain", "Ocean", "White Noise", "Forest"]) {
    await click("Play " + name);
    assert.equal(await p.evaluate(() => window.audible), 1);
  }
  await click("Pause Forest");
  await click("Play Forest");
  await click("Mute");
  await click("Unmute");
  await p.locator("input[type=range]").press("ArrowLeft");
  await click("Stop Forest");
  assert.equal(await p.evaluate(() => window.audible), 0);
  await click(/Add to Calm Kit · Rain/);
  console.log("Audio OK");
  await click("Open menu");
  await click(/Focus Mode/);
  await p
    .locator('input[type=text],input[placeholder^="Write"]')
    .fill("Read a chapter");
  await click("15 min");
  await click("45 min");
  await click("25 min");
  await click("Edit duration");
  await p.getByLabel("Custom minutes").fill("2");
  await click("Set duration");
  assert.equal(await p.getByLabel("Break reminders").inputValue(), "0");
  await p.getByLabel("Break reminders").selectOption("custom");
  await p.getByLabel("Reminder minutes").fill("1");
  await click("Set reminder");
  await p
    .getByLabel("Reminder sound", { exact: true })
    .selectOption("Warm bell");
  await click("Preview reminder sound");
  assert.equal(await p.evaluate(() => window.chimes), 2);
  await click("Start");
  await next(62);
  await text("A gentle reminder to take a break.");
  assert.equal(await p.evaluate(() => window.chimes), 4);
  await click("Open menu");
  await click("One-Minute Reset");
  await click("Start");
  await click("Reset timer");
  await go("focus");
  await click("Resume");
  await next(65);
  await text("Session complete");
  await click("Start another session");
  await click("Start");
  await next(12);
  await click("Complete Session");
  await click("Focus Summary");
  await text("Read a chapter");
  const sessions = await get("focus");
  assert.equal(sessions.length, 2);
  assert.equal(sessions[1].breaks, 1);
  assert.equal(sessions[1].seconds, 120);
  assert(sessions[0].seconds >= 12);
  await click("Clear focus history");
  await click("Confirm");
  assert.equal((await get("focus")).length, 0);
  console.log("Focus, reminder and summary OK");
  await click("Calm Kit");
  await p.locator(".stack input").fill("Stretch the legs");
  await p.locator(".stack textarea").fill("Take a few steps");
  await click("Add to Calm Kit");
  assert.equal((await get("kit")).length, 3);
  const save = p.waitForEvent("download", { timeout: 12000 });
  await click("Download PDF");
  await (await save).saveAs("test-results/kit.pdf");
  await p.pdf({ path: "test-results/print.pdf" });
  await click(/Remove from Calm Kit · Take a short walk/);
  await p.reload();
  await text("Stretch the legs");
  assert.equal((await get("kit")).length, 2);
  await p
    .locator("article")
    .filter({ hasText: "Rain" })
    .getByRole("button", { name: "Start activity" })
    .click();
  await text("Playing");
  await click("Stop Rain");
  console.log("Calm Kit OK");
  await click("Theme: Sage");
  await click("Dark");
  await p.waitForSelector("[data-theme=Dark]");
  assert.equal(await p.evaluate(() => window.transitions), 1);
  await p.reload();
  await p.waitForSelector("[data-theme=Dark]");
  await click("Accessibility");
  for (const label of ["High contrast", "Larger text", "Reduce motion"])
    await p.getByRole("switch", { name: label }).click();
  await click("Close");
  await click("Theme: Dark");
  await click("Light");
  assert.equal(await p.evaluate(() => window.transitions), 0);
  await click("Home");
  await p.keyboard.press("ArrowRight");
  await p.waitForSelector(".page1");
  await p.keyboard.press("ArrowLeft");
  await p.waitForSelector(".page0");
  await p.setViewportSize({ width: 360, height: 800 });
  await click("Quick tools");
  await click("Worry Note");
  await text("This note is temporary and is not saved.");
  await click("Open menu");
  await click(/Focus Summary/);
  await click("History");
  await text("Time in focus");
  await click("STRESSCARE");
  await p.waitForSelector(".page0");
  const client = await p.context().newCDPSession(p);
  for (const [type, x] of [
    ["touchStart", 270],
    ["touchMove", 130],
    ["touchEnd", 0],
  ])
    await client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x ? [{ x, y: 190 }] : [],
    });
  await p.waitForSelector(".page1");
  await click("Journal");
  await click("Great");
  await click("Save entry");
  await text("Entry saved.");
  await click("Privacy & data");
  await click("Delete all local data");
  await Promise.all([p.waitForEvent("load"), click("Confirm")]);
  await p.waitForSelector("main");
  assert.equal((await get("journal")).length, 0);
  assert.equal((await get("kit")).length, 0);
  console.log(
    "Appearance, accessible settings, keyboard, mobile and privacy OK",
  );
  assert.deepEqual(errors, []);
} catch (e) {
  console.error(errors, await p.locator("body").innerText());
  throw e;
} finally {
  await browser.close();
}
