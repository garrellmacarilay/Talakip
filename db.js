import { DatabaseSync } from "node:sqlite";
import { types, monthLabel } from "./shared.js";
export function openStore(path) {
  const db = new DatabaseSync(path);
  db.exec(`
 PRAGMA foreign_keys=ON;
 PRAGMA journal_mode=WAL;
 PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL,email TEXT UNIQUE,password TEXT);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS books(id INTEGER PRIMARY KEY AUTOINCREMENT,owner INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,kind TEXT NOT NULL,name TEXT NOT NULL,month TEXT NOT NULL,opening INTEGER NOT NULL,created INTEGER NOT NULL,edited INTEGER NOT NULL,opened INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY AUTOINCREMENT,book INTEGER NOT NULL REFERENCES books ON DELETE CASCADE,date TEXT NOT NULL,description TEXT NOT NULL,account TEXT NOT NULL,reference TEXT NOT NULL,debit INTEGER NOT NULL,credit INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS by_owner ON books(owner);
 CREATE INDEX IF NOT EXISTS by_book ON entries(book);
 `);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  function snapshot(user) {
    return {
      user: get("SELECT id,name,email FROM users WHERE id=?", user),
      books: all(
        "SELECT * FROM books WHERE owner=? ORDER BY opened DESC,id DESC",
        user,
      ),
      entries: all(
        "SELECT e.* FROM entries e JOIN books b ON e.book=b.id WHERE owner=? ORDER BY e.date DESC,e.id DESC",
        user,
      ),
    };
  }
  function create(user, { kind, name, month, opening }, time = Date.now()) {
    return run(
      "INSERT INTO books(owner,kind,name,month,opening,created,edited,opened) VALUES (?,?,?,?,?,?,?,?)",
      user,
      kind,
      name,
      month,
      opening,
      time,
      time,
      time,
    ).lastInsertRowid;
  }
  function add(book, { date, description, account, reference, debit, credit }) {
    return run(
      "INSERT INTO entries(book,date,description,account,reference,debit,credit) VALUES (?,?,?,?,?,?,?)",
      book,
      date,
      description,
      account,
      reference,
      debit,
      credit,
    ).lastInsertRowid;
  }
  function seed(user) {
    const examples = [
      ["ledger", "Cash on Hand", 62500],
      ["ledger", "Inventory", 98750.5],
      ["ledger", "Accounts Payable", -18200],
      ["ledger", "Utilities", 12400],
      ["journal", "", 0],
      ["receipts", "", 87450],
      ["disb", "", 52180.75],
      ["sales", "Sari-Sari", 93220],
      ["sales", "Online (GCash/Maya)", 31575],
    ];
    for (const [i, [kind, label, balance]] of examples.entries()) {
      const month = i === 2 || i === 3 ? "2026-09" : "2026-10";
      const id = create(
        user,
        {
          kind,
          name: [types[kind], label, monthLabel(month)]
            .filter(Boolean)
            .join(" - "),
          month,
          opening: Math.round(balance * 100),
        },
        Date.now() - i * 86400000,
      );
      if (i === 0) {
        add(id, {
          date: "2026-10-03",
          description: "Benta - Sari-sari",
          account: "Cash",
          reference: "OR-103",
          debit: 125000,
          credit: 0,
        });
        add(id, {
          date: "2026-10-05",
          description: "Bayad sa Meralco",
          account: "Utilities",
          reference: "",
          debit: 0,
          credit: 342000,
        });
        add(id, {
          date: "2026-10-07",
          description: "Restock - Bigas 25kg",
          account: "Inventory",
          reference: "INV-107",
          debit: 0,
          credit: 198000,
        });
      }
    }
  }
  return { db, run, get, all, transaction, snapshot, create, add, seed };
}
