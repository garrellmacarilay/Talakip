import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

// Live checks use a fresh, signed-out browser and never stop the live server.
const live = process.argv.includes("--live");
const port = "3189";
const origin = live ? "https://talakip.tech" : "http://127.0.0.1:" + port;
let server, browser;
async function start() {
  server = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: port, DB_PATH: ":memory:" },
    windowsHide: true,
  });
  server.stderr.pipe(process.stderr);
  await once(server.stdout, "data");
}
try {
  if (!live) await start();
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  const page = await browser.newPage();
  if (!live) {
    // Exercise the guidance shown on platforms without a native install event.
    await page.evaluateOnNewDocument(() => {
      window.addEventListener("beforeinstallprompt", (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
      });
    });
  }
  const client = await page.createCDPSession();
  await client.send("Page.enable");
  await page.setViewport({ width: 375, height: 812 });
  await page.goto(origin + "/");
  await page.evaluate(() => document.querySelector("footer").scrollIntoView());
  await page.waitForSelector(".install-link");
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const { data, errors } = await client.send("Page.getAppManifest");
  assert.deepEqual(errors, []);
  const manifest = JSON.parse(data);
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/dashboard");
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable"));
  for (const icon of manifest.icons) {
    const size = await page.evaluate(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img.naturalWidth + "x" + img.naturalHeight;
    }, icon.src);
    assert.equal(size, icon.sizes);
  }
  assert.deepEqual((await client.send("Page.getInstallabilityErrors")).installabilityErrors, []);
  console.log("Manifest, icons, worker and Chrome installability passed", origin);
  if (!live) {
    await page.click(".install-link");
    await page.waitForSelector(".install-help[open]", { visible: true });
    assert.equal(await page.$eval(".install-help", el => el.scrollWidth <= el.clientWidth), true);
    await page.click(".install-help button");
  }
  await page.goto(origin + manifest.start_url);
  await page.waitForSelector(".auth form");
  assert.equal(new URL(page.url()).pathname, "/login");
  const paths = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys()).find(k => k.startsWith("talakip-public-")));
    return (await cache.keys()).map(r => new URL(r.url).pathname);
  });
  assert.ok(paths.includes("/") && paths.includes("/offline.html"));
  assert.ok(paths.every(p => /^\/(?:$|offline\.(?:html|css)$|manifest\.webmanifest$|icons\/|assets\/)/.test(p)));
  console.log("Signed-out launch and public-only cache passed");
  if (!live) {
    const exit = once(server, "exit");
    server.kill();
    await exit;
    await page.goto(origin + "/dashboard?kind=sales");
    await page.waitForSelector('a[href="/#demo"]');
    assert.equal(await page.$eval("h1", h => h.textContent), "You’re offline");
    assert.equal(await page.evaluate(() => fetch("/api/session").then(() => true, () => false)), false);
    mkdirSync("test-results", { recursive: true });
    await page.screenshot({ path: "test-results/offline.png" });
    await page.click('a[href="/#demo"]');
    await page.waitForSelector("#demo");
    await page.click("#sale");
    await page.waitForSelector("#editor[open]");
    await page.goto(origin + "/dashboard?kind=sales");
    await start();
    await page.click("main a:first-of-type");
    await page.waitForSelector(".auth form");
    assert.equal(new URL(page.url()).pathname, "/login");
    console.log("Offline workspace fallback, sample ledger and reconnection passed");
  }
} finally {
  await browser?.close();
  server?.kill();
}

