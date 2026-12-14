import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const port = Number(process.env.TEST_PORT || 3188);
const origin = "http://127.0.0.1:" + port;
mkdirSync("test-results", { recursive: true });
const server = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: String(port), DB_PATH: ":memory:" },
  windowsHide: true,
});
server.stderr.pipe(process.stderr);
let browser;
try {
  await new Promise((ok, fail) => {
    server.stdout.once("data", ok);
    server.once("exit", () => fail(Error("Server stopped")));
  });
  browser = await puppeteer.launch({
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") console.log(msg.text());
  });
  const go = async (url) => {
    await page.goto(origin + url);
    await page.waitForSelector("main, .auth form");
  };
  const click = async (s) => {
    await page.waitForSelector(s, { visible: true });
    await page.click(s);
  };
  const press = async (text) => {
    const b = await page.waitForFunction(
      (t) =>
        Array.from(document.querySelectorAll("button")).find(
          (b) => b.innerText.trim() === t,
        ),
      {},
      text,
    );
    await b.click();
  };
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "test-results/" + name + ".png",
      fullPage: true,
    });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      name + " overflow",
    );
  };
  const widths = [1440, 390, 320, 768, 1024];
  for (const route of [
    "/dashboard",
    "/inbox",
    "/transactions",
    "/books/1",
    "/profile",
    "/kua-kip",
  ]) {
    const res = await fetch(origin + route, { redirect: "manual" });
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("location"), "/login");
  }
  for (const width of widths) {
    await page.setViewport({ width, height: width < 500 ? 812 : 900 });
    await go("/dashboard");
    assert.equal(new URL(page.url()).pathname, "/login");
    await shot("login-" + width);
    await click('.auth a[href="/signup"]');
    await page.waitForSelector("[name=confirmation]");
    await shot("signup-" + width);
  }
  const credentials = async () => {
    await page.type("[name=email]", "tester@example.com");
    await page.type("[name=password]", "private-test-password");
  };
  await page.type("[name=name]", "Tester");
  await credentials();
  await page.type("[name=confirmation]", "not-the-same-password");
  await press("Create account");
  await page.waitForSelector("[role=alert]");
  await page.click("[name=confirmation]", { clickCount: 3 });
  await page.type("[name=confirmation]", "private-test-password");
  await press("Create account");
  await page.waitForSelector(".library .empty");
  await click(".new");
  await page.click("dialog [name=title]", { clickCount: 3 });
  await page.type("dialog [name=title]", "Inventory");
  await click("dialog button.primary");
  await page.waitForSelector(".balances");
  await go("/login");
  assert.equal(new URL(page.url()).pathname, "/dashboard");
  await go("/profile");
  await press("Sign out");
  await click('.hero a[href="#sample"]');
  await page.waitForSelector("#demo");
  const palette = (button, selected) =>
    page.evaluate(
      (button, selected) => {
        const style = (selector) =>
          getComputedStyle(document.querySelector(selector));
        return {
          button: style(button).backgroundImage,
          ink: style("h1").color,
          selected: style(selected).color,
          highlight: style(selected).backgroundColor,
        };
      },
      button,
      selected,
    );
  const landing = await palette("header .btn", '.tabs [aria-pressed="true"]');
  assert.match(landing.button, /linear-gradient/);
  await go("/dashboard");
  assert.equal(new URL(page.url()).pathname, "/login");
  await credentials();
  await press("Log in");
  await page.waitForSelector(".files .file");
  console.log("Protected pages, signup, logout and login passed");
  const background = (selector) =>
    page.$eval(selector, (el) => getComputedStyle(el).backgroundColor);
  const white = "rgb(255, 255, 255)";
  const dashboardPalette = () => palette(".new", 'nav [aria-current="page"]');
  await page.setViewport({ width: 1440, height: 900 });
  await page.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: "light" },
  ]);
  assert.deepEqual(await dashboardPalette(), landing);
  await page.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: "dark" },
  ]);
  for (const width of [1440, 320]) {
    await page.setViewport({ width, height: 900 });
    await go("/dashboard");
    assert.notEqual(await background("html"), white);
    assert.equal((await dashboardPalette()).button, landing.button);
    await click('[aria-label="Switch to white mode"]');
    await page.waitForSelector('[aria-label="Switch to dark mode"]');
    assert.equal(await background("html"), white);
    assert.equal(await background(".library"), white);
    assert.equal(await background(".tips a"), white);
    if (width === 1440) assert.deepEqual(await dashboardPalette(), landing);
    await shot("white-dashboard-" + width);
    await go("/profile");
    const appearance = "main form select";
    assert.equal(await page.$eval(appearance, (el) => el.value), "white");
    await click(".theme-switch");
    assert.equal(await page.$eval(appearance, (el) => el.value), "dark");
    assert.notEqual(await background("html"), white);
    await page.select(appearance, "white");
    await page.reload();
    await page.waitForSelector(appearance);
    assert.equal(await background("html"), white);
    await page.select(appearance, "auto");
    assert.notEqual(await background("html"), white);
  }
  console.log(
    "White mode, profile sync, persistence and system override passed",
  );
  for (const width of widths) {
    await page.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: width === 320 ? "dark" : "light" },
    ]);
    await page.setViewport({ width, height: 900 });
    await go("/dashboard");
    await page.waitForSelector(".files .file");
    await shot("dashboard-" + width);
    await click(".bar .icon");
    await page.waitForSelector(".list .file");
    await click(".bar .icon");
    await page.type("input[type=search]", "inventory");
    assert.equal(await page.$$eval(".file", (list) => list.length), 1);
    await click(".fileOpen");
    await page.waitForSelector(".balances");
    await shot("editor-" + width);
    await go("/transactions");
    await shot("transactions-" + width);
    await go("/inbox");
    await shot("inbox-" + width);
    await go("/profile");
    await shot("profile-" + width);
    await go("/kua-kip");
    await shot("kip-" + width);
    console.log("Layouts OK", width);
  }
  await page.setViewport({ width: 375, height: 812 });
  await go("/dashboard");
  await press("Cash Receipts");
  await click(".new");
  await click("dialog button.primary");
  await page.waitForSelector(".balances");
  await press("New entry");
  for (const width of [320, 390, 480, 600, 375]) {
    await page.setViewport({ width, height: width === 375 ? 812 : 500 });
    const fits = await page.$eval("dialog[open]", (dialog) => {
      const rect = dialog.getBoundingClientRect();
      return rect.left >= 12 && Math.abs(rect.left + rect.right - innerWidth) <= 1 &&
        rect.top >= 12 && rect.bottom <= innerHeight - 12 &&
        dialog.scrollWidth <= dialog.clientWidth;
    });
    assert.ok(fits, "Entry dialog spacing at " + width);
  }
  await page.type("[name=description]", "Delivery fee");
  await press("Use Delivery expense");
  await page.type("[name=amount]", "41.52");
  await press("Save entry");
  await page.waitForSelector("button.columns");
  await page.reload();
  await page.waitForSelector("button.columns");
  assert.match(await page.$eval(".balances", (e) => e.innerText), /41.52/);
  await click("button.columns");
  await page.type("[name=reference]", "ABC");
  await press("Save entry");
  await page.waitForFunction(() =>
    document.querySelector(".rows")?.innerText.includes("ABC"),
  );
  await go("/kua-kip");
  await click(".choice:nth-last-child(1)");
  await click(".choice");
  await press("Summarize entries");
  await page.waitForFunction(() =>
    document.querySelector(".feed").innerText.includes("41.52"),
  );
  await go("/profile");
  await press("Sign out");
  await click('.hero a[href="#sample"]');
  await page.waitForSelector("#demo");
  await page.waitForSelector(".record");
  await click("#sale");
  await click("#accept");
  await click("#entry .btn");
  await page.waitForFunction(() =>
    document.querySelector("#totals strong").innerText.includes("49,000"),
  );
  await click("#reset");
  await click("#tagalog");
  await page.waitForFunction(() =>
    document.querySelector("#hint").innerText.includes("Nagbayad"),
  );
  await click("#close");
  await shot("home");
  assert.deepEqual(errors, []);
  console.log(
    "Create, reload, edit, document summary, registration, sign out and landing page passed",
  );
} finally {
  await browser?.close();
  server.kill();
}
