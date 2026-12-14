import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { openStore } from "../db.js";
import { api } from "../api.js";
import ExcelJS from "exceljs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";

test("books survive closing and reopening SQLite", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "talakip-test-"));
  const file = join(directory, "test.db");
  let store = openStore(file);
  t.after(() => {
    store.db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const id = store.run(
    "INSERT INTO users(name) VALUES(?)",
    "Persistence test",
  ).lastInsertRowid;
  store.seed(id);
  const before = store.snapshot(id);
  store.db.close();
  store = openStore(file);
  assert.deepEqual(store.snapshot(id), before);
});

test("private books, entries, session lifecycle and actual exports", async (t) => {
  const store = openStore(":memory:");
  const app = express().use("/api", api(store));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => {
    server.close();
    store.db.close();
  });
  function client(cookie = "") {
    let user = "";
    return async (url, method = "GET", body, status = 200) => {
      const r = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api" + url,
        {
          method,
          headers: {
            cookie,
            "X-TalaKip": "1",
            "X-Workspace": String(user),
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        },
      );
      if (r.headers.get("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      assert.equal(r.status, status, method + " " + url);
      if (url.includes("export/")) return Buffer.from(await r.arrayBuffer());
      const d = await r.json();
      if (d?.user) user = d.user.id;
      return d;
    };
  }
  const a = client(),
    b = client();
  await a("/workspace", "GET", undefined, 401);
  await a("/demo", "POST", {}, 401);
  const oldGuest = store.run(
    "INSERT INTO users(name) VALUES(?)",
    "Guest",
  ).lastInsertRowid;
  const oldToken = "a".repeat(64);
  store.run(
    "INSERT INTO sessions VALUES (?,?,?)",
    createHash("sha256").update(oldToken).digest("hex"),
    oldGuest,
    Date.now() + 60000,
  );
  await client("tk=" + oldToken)("/workspace", "GET", undefined, 401);
  const details = {
    name: "Test store",
    email: "test@example.com",
    password: "local-test-12345",
  };
  assert.equal((await a("/register", "POST", details)).books.length, 0);
  await b("/register", "POST", { ...details, email: "second@example.com" });
  const file = {
    kind: "ledger",
    name: "Inventory",
    month: "2026-02",
    opening: 125,
  };
  const { id } = await a("/books", "POST", file, 201);
  const url = "/books/" + id;
  await b(url, "PATCH", { name: "wrong user" }, 404);
  await b(url + "/export/pdf", "GET", undefined, 404);
  const row = {
    date: "2026-02-28",
    description: "Sale",
    account: "Cash",
    reference: "",
    debit: 100500,
    credit: 0,
  };
  for (const invalid of [
    { date: "2026-02-29" },
    { credit: 1 },
    { debit: -1 },
    { debit: 0.5 },
    { description: " " },
  ])
    await a(url + "/entries", "POST", { ...row, ...invalid }, 400);
  const { id: entry } = await a(url + "/entries", "POST", row, 201);
  await a(url + "/entries/" + entry, "PUT", { ...row, reference: "ABC" });
  await a(url, "PATCH", { name: "Cash" });
  const copy = await a(url + "/duplicate", "POST", {}, 201);
  assert.equal(copy.entries.length, 2);
  assert.equal(copy.entries[0].reference, "ABC");
  await a("/books/" + copy.id + "/entries/" + entry, "DELETE", {}, 404);
  const pdf = await a(url + "/export/pdf");
  assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await a(url + "/export/xlsx"));
  assert.equal(workbook.worksheets[0].getCell("E4").value, 1005);
  await a("/logout", "POST");
  await a(url, "DELETE", {}, 401);
  await a(
    "/login",
    "POST",
    { ...details, password: "incorrect-password" },
    401,
  );
  const again = await a("/login", "POST", details);
  assert.equal(again.books.length, 2);
  await a(url + "/entries/" + entry, "DELETE");
  const result = await a("/books/" + copy.id, "DELETE");
  assert.equal(result.entries.length, 0);
  assert.equal(result.books.length, 1);
});
