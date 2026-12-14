import express from "express";
import { rateLimit } from "express-rate-limit";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { types } from "./shared.js";
import { exportFile } from "./exports.js";
const derive = promisify(scrypt);
const random = () => randomBytes(32).toString("hex");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const lifetime = 30 * 86400000;
export function session(store, req) {
  const token = req.headers.cookie?.match(
    /(?:^|; *)tk=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  const key = hash(token || "");
  const uid =
    token &&
    store.get(
      "SELECT s.user FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>? AND u.email IS NOT NULL AND u.password IS NOT NULL",
      key,
      Date.now(),
    )?.user;
  return { key, uid };
}
function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
function field(s, max, label, optional = false) {
  check(
    typeof s === "string" && (optional || s.trim()) && s.length <= max,
    "Check " + label + ".",
  );
  return s.trim();
}
function amount(n, signed = false) {
  check(
    Number.isSafeInteger(n) && Math.abs(n) <= 99999999999 && (signed || n >= 0),
    "Check the amount.",
  );
  return n;
}
export function api(store) {
  const app = express.Router();
  const { run, get, snapshot, transaction, create, add } = store;
  const cookieOpts = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.SECURE_COOKIE === "true",
    path: "/",
  };
  app.use(express.json({ limit: "24kb" }));
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    check(
      req.method === "GET" || req.get("X-TalaKip") === "1",
      "Invalid request.",
      403,
    );
    const { key, uid } = session(store, req);
    req.key = key;
    req.uid = uid;
    next();
  });
  function start(req, res, user) {
    const token = random();
    transaction(() => {
      run(
        "DELETE FROM sessions WHERE expires<=? OR token=?",
        Date.now(),
        req.key,
      );
      run(
        "INSERT INTO sessions VALUES(?,?,?)",
        hash(token),
        user,
        Date.now() + lifetime,
      );
      run(
        "DELETE FROM users WHERE email IS NULL AND id NOT IN (SELECT user FROM sessions)",
      );
    });
    res
      .cookie("tk", token, { ...cookieOpts, maxAge: lifetime })
      .json(snapshot(user));
  }
  app.get("/session", (req, res) => res.json({ signedIn: Boolean(req.uid) }));
  app.post("/logout", (req, res) => {
    run("DELETE FROM sessions WHERE token=?", req.key);
    res.clearCookie("tk", cookieOpts).json(null);
  });
  app.use(
    ["/login", "/register"],
    rateLimit({
      windowMs: 60000,
      limit: 20,
      message: { error: "Please wait a minute and try again." },
    }),
  );
  app.post(["/register", "/login"], async (req, res) => {
    const { name, email: raw, password } = req.body || {};
    const email = field(raw, 254, "email").toLowerCase();
    check(
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
      "Enter a valid email address.",
    );
    check(
      typeof password === "string" &&
        password.length >= 10 &&
        password.length <= 128,
      "Use 10–128 characters for your password.",
    );
    const registering = req.path === "/register";
    const account = get("SELECT id,password FROM users WHERE email=?", email);
    const [salt, expected] = (
      !registering && account ? account.password : random()
    ).split(":");
    const key = await derive(password, salt, 64);
    if (registering) {
      const result = run(
        "INSERT OR IGNORE INTO users(name,email,password) VALUES(?,?,?)",
        field(name, 64, "business name"),
        email,
        salt + ":" + key.toString("hex"),
      );
      check(result.changes, "Email already registered. Sign in instead.", 409);
      return start(req, res, result.lastInsertRowid);
    }
    check(
      account && timingSafeEqual(Buffer.from(expected, "hex"), key),
      "Incorrect email or password.",
      401,
    );
    start(req, res, account.id);
  });
  app.use((req, res, next) => {
    check(req.uid, "Please sign in again.", 401);
    if (req.method !== "GET")
      check(
        req.get("X-Workspace") === String(req.uid),
        "Workspace changed. Refresh this tab.",
        409,
      );
    next();
  });
  app.get("/workspace", (req, res) => res.json(snapshot(req.uid)));
  app.patch("/profile", (req, res) => {
    run(
      "UPDATE users SET name=? WHERE id=?",
      field(req.body?.name, 64, "business name"),
      req.uid,
    );
    res.json(snapshot(req.uid));
  });
  app.post("/books", (req, res) => {
    const { name, kind, month, opening } = req.body || {};
    check(
      typeof kind === "string" && Object.hasOwn(types, kind),
      "Select a book type.",
    );
    check(
      typeof month === "string" && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month),
      "Select a valid month.",
    );
    const id = create(req.uid, {
      kind,
      name: field(name, 100, "file name"),
      month,
      opening: amount(opening, true),
    });
    res.status(201).json({ ...snapshot(req.uid), id });
  });
  app.use("/books/:id", (req, res, next) => {
    req.book = get(
      "SELECT * FROM books WHERE owner=? AND id=?",
      req.uid,
      req.params.id,
    );
    check(req.book, "Book not found.", 404);
    next();
  });
  app.patch("/books/:id", (req, res) => {
    if (req.body?.opened === true)
      run("UPDATE books SET opened=? WHERE id=?", Date.now(), req.book.id);
    else
      run(
        "UPDATE books SET name=?,edited=? WHERE id=?",
        field(req.body?.name, 100, "file name"),
        Date.now(),
        req.book.id,
      );
    res.json(snapshot(req.uid));
  });
  app.delete("/books/:id", (req, res) => {
    run("DELETE FROM books WHERE id=?", req.book.id);
    res.json(snapshot(req.uid));
  });
  app.post("/books/:id/duplicate", (req, res) => {
    const id = transaction(() => {
      const book = req.book;
      const id = create(req.uid, {
        ...book,
        name: book.name.slice(0, 93) + " (copy)",
      });
      run(
        "INSERT INTO entries(book,date,description,account,reference,debit,credit) SELECT ?,date,description,account,reference,debit,credit FROM entries WHERE book=?",
        id,
        book.id,
      );
      return id;
    });
    res.status(201).json({ ...snapshot(req.uid), id });
  });
  app.get("/books/:id/export/:format", async (req, res) => {
    const format = req.params.format;
    check(["pdf", "xlsx"].includes(format), "Choose PDF or Excel.");
    const entries = store.all(
      "SELECT * FROM entries WHERE book=? ORDER BY date,id",
      req.book.id,
    );
    const output = await exportFile(format, req.book, entries);
    res
      .attachment(
        "TalaKip-" + req.book.month + "-" + req.book.id + "." + format,
      )
      .send(output);
  });
  function entry(req, res) {
    const book = req.book.id;
    const id = transaction(() => {
      const rowId = req.params.row;
      if (rowId)
        check(
          get("SELECT id FROM entries WHERE id=? AND book=?", rowId, book),
          "Entry not found.",
          404,
        );
      run("UPDATE books SET edited=? WHERE id=?", Date.now(), book);
      if (req.method === "DELETE") {
        run("DELETE FROM entries WHERE id=? AND book=?", rowId, book);
        return;
      }
      const { date, description, account, reference, debit, credit } =
        req.body || {};
      check(
        typeof date === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(date) &&
          date.slice(0, 7) === req.book.month &&
          Number.isFinite(Date.parse(date)) &&
          new Date(date).toISOString().startsWith(date),
        "Choose a valid date in the book month.",
      );
      check(
        amount(debit) > 0 !== amount(credit) > 0,
        "Enter one debit or credit.",
      );
      const values = {
        date,
        description: field(description, 120, "particulars"),
        account: field(account, 60, "account"),
        reference: field(reference, 60, "reference", true),
        debit,
        credit,
      };
      if (!rowId) return add(book, values);
      run(
        "UPDATE entries SET date=?,description=?,account=?,reference=?,debit=?,credit=? WHERE id=? AND book=?",
        ...Object.values(values),
        rowId,
        book,
      );
      return Number(rowId);
    });
    res
      .status(req.method === "POST" ? 201 : 200)
      .json({ ...snapshot(req.uid), id });
  }
  app.post("/books/:id/entries", entry);
  app.put("/books/:id/entries/:row", entry);
  app.delete("/books/:id/entries/:row", entry);
  app.use((req, res) => res.status(404).json({ error: "Not found." }));
  app.use((err, req, res, next) => {
    if (!err.status) console.error(err);
    res.status(err.status || 500).json({
      error: err.type
        ? "Invalid request."
        : err.status
          ? err.message
          : "Could not complete the request.",
    });
  });
  return app;
}
