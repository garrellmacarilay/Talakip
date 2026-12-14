import { defineConfig } from "vite";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Rebuild the service worker whenever the public shell or its Vite assets change.
function offlineShell() {
  const template = "src/service-worker.js";
  return {
    name: "talakip-offline",
    buildStart() {
      this.addWatchFile(template);
    },
    writeBundle({ dir }, bundle) {
      const files = [
        "index.html",
        "offline.html",
        "offline.css",
        "manifest.webmanifest",
        "icons/talakip.svg",
        "icons/icon-180.png",
        "icons/icon-192.png",
        "icons/icon-512.png",
        "icons/maskable-512.png",
        ...Object.keys(bundle)
          .filter((key) => key.startsWith("assets/"))
          .sort(),
      ];
      const worker = readFileSync(template, "utf8");
      const hash = createHash("sha256").update(worker);
      for (const file of files) {
        hash.update(file).update(readFileSync(join(dir, file)));
      }
      const urls = files.map((file) =>
        file === "index.html" ? "/" : "/" + file,
      );
      writeFileSync(
        join(dir, "sw.js"),
        `const VERSION = "${hash.digest("hex").slice(0, 16)}";\n` +
          `const PUBLIC_FILES = ${JSON.stringify(urls)};\n` +
          worker,
      );
    },
  };
}

export default defineConfig({
  plugins: [sharedMarketingLayout(), offlineShell()],
  build: {
    rollupOptions: { input: ["index.html", "pricing.html", "app.html"] },
  },
});

// Reuse the static homepage navigation, footer and icon symbols before Vite resolves asset URLs.
function sharedMarketingLayout() {
  return {
    name: "shared-marketing-layout",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        if (ctx.path !== "/pricing.html") return;
        const home = readFileSync("index.html", "utf8");
        const header = home.slice(
          home.indexOf("<header>"),
          home.indexOf("</header>") + 9,
        );
        const footer = home.slice(
          home.indexOf("<footer"),
          home.indexOf("</body>"),
        );
        const links = (markup) =>
          markup
            .replaceAll('href="#top"', 'href="/"')
            .replaceAll('href="#', 'href="/#')
            .replaceAll('use href="/#', 'use href="#');
        return html
          .replace(
            "<!-- site-header -->",
            links(header).replaceAll(
              'href="/pricing"',
              'href="/pricing" aria-current="page"',
            ),
          )
          .replace("<!-- site-footer -->", links(footer));
      },
    },
  };
}
