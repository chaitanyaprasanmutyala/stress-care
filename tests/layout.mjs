import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ reducedMotion: "reduce", hasTouch: true });
  const issues = [];
  p.on("pageerror", (e) => issues.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text());
  });
  await p.goto(process.env.URL || "http://localhost:3000");
  await p.waitForSelector("main");
  await p.evaluate(() => document.fonts.ready);
  fs.mkdirSync("test-results", { recursive: true });
  for (const w of [360, 375, 390, 430, 768, 961, 1024, 1275, 1440]) {
    const h = w < 500 ? 800 : w === 1275 ? 724 : 900;
    await p.setViewportSize({ width: w, height: h });
    for (const [i, name] of [
      "home",
      "breaks",
      "check-in",
      "your-break",
      "journal",
      "focus",
      "kit",
      "tools",
      "reset",
      "sounds",
      "summary",
    ].entries()) {
      await p.evaluate((hash) => (location.hash = hash), name);
      await p.waitForSelector(".page" + i);
      const result = await p.evaluate(() => {
        const bad = [];
        if (document.querySelector(".pager"))
          bad.push("Page controls left behind");
        if (
          innerWidth > 760 &&
          document.querySelector(".page0") &&
          document.querySelector(".lake").getBoundingClientRect().left >
            innerWidth / 2
        )
          bad.push("Cover is reversed");
        if (
          innerWidth > 760 &&
          document.querySelector(".page5") &&
          document.querySelector(".clock").getBoundingClientRect().left >
            innerWidth / 2
        )
          bad.push("Focus is reversed");

        if (document.documentElement.scrollWidth > innerWidth)
          bad.push("page overflow");
        for (const el of document.querySelectorAll(
          "button,textarea,input,select,.leaf,.digits,.stats,.row,.chart",
        )) {
          const b = el.getBoundingClientRect();
          if (!b.width || !b.height) continue;
          if (
            b.left < -0.1 ||
            b.right > innerWidth + 0.1 ||
            (el.scrollWidth > el.clientWidth + 2 &&
              el.tagName !== "INPUT" &&
              !el.closest(".shortcuts"))
          )
            bad.push(el.outerHTML.slice(0, 80));
        }
        return bad;
      });
      if (result.length) issues.push({ w, name, result });
      if (
        (w === 360 && [0, 1, 4, 5, 9].includes(i)) ||
        (w === 1275 && [0, 1, 5, 8].includes(i))
      )
        await p.screenshot({ path: "test-results/" + name + w + ".png" });
    }
    console.log("Checked 11 pages at", w);
  }
  console.log(issues.slice(0, 12));
  assert.equal(issues.length, 0);
} finally {
  await browser.close();
}
