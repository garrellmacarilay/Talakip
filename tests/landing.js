import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const live = process.argv.includes("--live");
const port = "3191";
const origin = live ? "https://talakip.tech/" : "http://127.0.0.1:" + port;
let server, browser;
try {
  if (!live) {
    server = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: port, DB_PATH: ":memory:" },
      windowsHide: true,
    });
    server.stderr.pipe(process.stderr);
    await once(server.stdout, "data");
  }
  browser = await puppeteer.launch({
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  const page = await browser.newPage();
  const problems = [];
  page.on("pageerror", (err) => problems.push(err.message));
  page.on("response", (res) => {
    if (res.status() >= 400) problems.push(res.url());
  });
  mkdirSync("test-results", { recursive: true });
  await page.goto(origin, { waitUntil: "networkidle2" });

  await page.evaluate(() => document.fonts.ready);
  for (const width of [360, 768, 1280, 1440, 390, 320, 1024, 1920]) {
    await page.setViewport({ width, height: width <= 390 ? 844 : 960 });
    await page.waitForFunction((w) => innerWidth === w, {}, width);
    const layout = await page.evaluate(async () => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      return {
        width: document.documentElement.scrollWidth,
        headings: document.querySelectorAll("h1").length,
        demoVisible: rect("#preview").top < innerHeight,
      };
    });
    console.log(width, layout);
    await page.screenshot({
      path:
        "test-results/" +
        (live ? "live" : "local") +
        "-landing-" +
        width +
        ".png",
    });
    assert.equal(layout.width, width);
    assert.ok(layout.headings === 1 && layout.demoVisible);
  }
  await page.click('.hero a[href="#sample"]');
  await page.waitForSelector("#demo .record");
  await page.waitForFunction(
    () =>
      Math.abs(
        document.querySelector("#sample").getBoundingClientRect().top -
          parseFloat(
            getComputedStyle(document.documentElement).scrollPaddingTop,
          ),
      ) < 2,
  );
  await page.click("#demo [data-add]");
  await page.waitForSelector("#editor[open]");
  await page.click("#close");
  for (const enabled of [false, true]) {
    await page.setJavaScriptEnabled(enabled);
    for (const route of ["/pricing", "/"]) {
      await page.goto(new URL(route, origin).href);
      await page.keyboard.press("Tab");
      assert.equal(
        await page.evaluate(() => document.activeElement.className),
        "skip",
      );
      assert.equal(
        await page.evaluate(
          () => getComputedStyle(document.activeElement).outlineStyle,
        ),
        "solid",
      );
      await page.evaluate(() => document.fonts.ready);
      for (const width of [360, 768, 1280]) {
        await page.setViewport({ width, height: 900, deviceScaleFactor: 0.65 });
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          width,
        );
        assert.equal(await page.$$eval("h1", (nodes) => nodes.length), 1);
        assert.equal(
          await page.$eval('header nav a[href="/pricing"]', (el) =>
            el.textContent.trim(),
          ),
          "Pricing",
        );
        if (route === "/pricing") {
          assert.equal(
            await page.$$eval(".comparison tbody tr", (rows) => rows.length),
            6,
          );
          assert.equal(
            await page.$eval("main .split a", (a) => a.hash),
            "#sample",
          );
        }
        if (enabled)
          await page.screenshot({
            path:
              "test-results/" +
              (route === "/" ? "home" : "pricing") +
              width +
              ".png",
          });
      }
    }
  }
  assert.deepEqual(problems, []);
} finally {
  await browser?.close();
  server?.kill();
}
