import express from "express";
import helmet from "helmet";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { openStore } from "./db.js";
import { api, session } from "./api.js";
if (process.argv.includes("--dev")) {
  const { build } = await import("vite");
  const watcher = await build({
    build: { watch: { exclude: ["data/**", "dist/**"] } },
  });
  await new Promise((ok, fail) =>
    watcher.on("event", (e) => {
      if (e.code === "END") ok();
      if (e.code === "ERROR") fail(e.error);
    }),
  );
}
mkdirSync("data", { recursive: true });
const store = openStore(process.env.DB_PATH || "data/talakip.db");
const app = express();
// The cloud Compose network accepts requests only through its Caddy proxy.
if (process.env.BEHIND_CADDY === "true") app.set("trust proxy", 1);
app.use(
  helmet({
    strictTransportSecurity: process.env.SECURE_COOKIE === "true" ? { maxAge: 31536000 } : false,
    contentSecurityPolicy: {
      directives: { "upgrade-insecure-requests": null },
    },
  }),
);
app.use("/api", api(store));
app.get("/pricing", (_req, res) => res.sendFile(resolve("dist/pricing.html")));
app.get(["/login", "/signup", "/register"], (req, res) => {
  res.set("Cache-Control", "no-store");
  if (session(store, req).uid) return res.redirect("/dashboard");
  res.sendFile(resolve("dist/app.html"));
});
app.get(
  [
    "/dashboard",
    "/books/:id",
    "/transactions",
    "/inbox",
    "/kua-kip",
    "/profile",
    "/app.html",
  ],
  (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!session(store, req).uid) return res.redirect("/login");
    if (req.path === "/app.html") return res.redirect("/dashboard");
    res.sendFile(resolve("dist/app.html"));
  },
);
app.use(express.static(resolve("dist"), {
  setHeaders(res, file) {
    if (file.endsWith("sw.js") || file.endsWith(".webmanifest")) {
      res.set("Cache-Control", "no-cache");
    }
  },
}));
const port = Number(process.env.PORT || 3000);
const host = process.env.BIND_ADDRESS || "127.0.0.1";
app.listen(port, host, () =>
  console.log(`TalaKip listening on http://${host}:${port}`),
);
