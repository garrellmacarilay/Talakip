import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  EllipsisVertical,
  LayoutGrid,
  List,
  CloudCheck,
  FileSpreadsheet,
  FileText,
  Plus,
  Copy,
  PenLine,
  Trash2,
  BookOpen,
  Sparkles,
  ClipboardCheck,
  ChevronRight,
  Inbox,
} from "lucide-react";
import { types, monthLabel, total, peso } from "../shared";
const today = new Date().toLocaleDateString("sv-SE", {
  timeZone: "Asia/Manila",
});
const dateText = (date) =>
  new Date(date).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const params = new URLSearchParams(location.search);
const names = Object.keys(types);
function change(key, value) {
  const url = new URL(location.href);
  url.searchParams.set(key, value);
  history.replaceState(null, "", url);
}
function open(ctx, book) {
  ctx.save("/books/" + book.id, "PATCH", { opened: true }, "", () =>
    location.assign("/books/" + book.id),
  );
}
function SearchBox({ value, set, placeholder }) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </label>
  );
}
function Options({ ctx, book }) {
  return (
    <button
      className="icon dots"
      aria-label={"Options for " + book.name}
      onClick={() => ctx.show({ book, type: "options", title: book.name })}
    >
      <EllipsisVertical />
    </button>
  );
}
function Tips() {
  return (
    <section className="tips">
      <h2>Tips &amp; Paalala</h2>
      <div>
        {[
          [
            ClipboardCheck,
            "Check your references",
            "Review entries that still need a receipt or invoice number.",
            "/inbox",
          ],
          [
            Sparkles,
            "Ask Kua Kip",
            "Tanungin si Kua Kip tungkol sa iyong mga tala.",
            "/kua-kip",
          ],
          [
            BookOpen,
            "Before month-end",
            "Compare your entries with your receipts and bank statements.",
            "/transactions",
          ],
        ].map(([Icon, title, text, url]) => (
          <a key={title} href={url}>
            <Icon />
            <h3>{title}</h3>
            <p>{text}</p>
            <ChevronRight />
          </a>
        ))}
      </div>
    </section>
  );
}
export function Dashboard({ ctx }) {
  const [kind, setKind] = useState(
    names.includes(params.get("kind")) ? params.get("kind") : "ledger",
  );
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("opened");
  const [grid, setGrid] = useState(localStorage.getItem("layout") !== "list");
  const chosen = useRef(null);
  useEffect(() => {
    const el = chosen.current;
    el.parentNode.scrollLeft = el.offsetLeft - 12;
  }, [kind]);
  const files = ctx.books
    .filter(
      (b) =>
        b.kind === kind &&
        b.name.toLowerCase().includes(q.toLowerCase().trim()),
    )
    .sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : b[sort] - a[sort],
    );

  return (
    <>
      <div className="bookTabs" role="group" aria-label="Book type">
        {names.map((k) => (
          <button
            key={k}
            ref={kind === k ? chosen : null}
            aria-pressed={kind === k}
            onClick={() => {
              change("kind", k);
              setQ("");
              setKind(k);
            }}
          >
            {types[k]}
          </button>
        ))}
      </div>
      <section className="paper library">
        <div className="split tools">
          <SearchBox value={q} set={setQ} placeholder="Search files" />
          <span className="sync">
            <CloudCheck />
            Saved to workspace
          </span>
        </div>
        <div className="split bar">
          <h2>Recent</h2>
          <div className="actions">
            <select
              aria-label="Sort files"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="opened">Last opened</option>
              <option value="name">Name</option>
              <option value="created">Date created</option>
            </select>
            <button
              className="icon"
              aria-label={grid ? "List view" : "Grid view"}
              onClick={() => {
                localStorage.setItem("layout", grid ? "list" : "grid");
                setGrid(!grid);
              }}
            >
              {grid ? <List /> : <LayoutGrid />}
            </button>
          </div>
        </div>
        <div className={grid ? "files" : "list"}>
          {files.map((book) => (
            <article className="file" key={book.id}>
              <button
                className="fileOpen"
                onClick={() => open(ctx, book)}
                aria-label={"Open " + book.name}
              >
                {grid ? (
                  <div className="preview" aria-hidden="true">
                    <div className="sheet">
                      <b>{types[kind]}</b>
                      <span>{monthLabel(book.month)}</span>
                      <i>
                        <span>
                          <s />
                          <s>Opening</s>
                          <s>{peso(book.opening)}</s>
                        </span>
                        {ctx.entries
                          .filter((r) => r.book === book.id)
                          .slice(0, 4)
                          .reverse()
                          .map((r) => (
                            <span key={r.id}>
                              <s>{r.date.slice(-2)}</s>
                              <s>{r.description}</s>
                              <s>{r.debit ? peso(r.debit) : ""}</s>
                              <s>{r.credit ? peso(r.credit) : ""}</s>
                            </span>
                          ))}
                      </i>
                    </div>
                  </div>
                ) : (
                  <FileSpreadsheet />
                )}
                <div className="caption">
                  <h3>{book.name}</h3>
                  <small>Edited {dateText(book.edited)}</small>
                </div>
              </button>
              <Options book={book} ctx={ctx} />
            </article>
          ))}
        </div>
        {!files.length && (
          <div className="empty">
            <BookOpen />
            <h3>
              {q
                ? "Walang nahanap na file."
                : "No files in " + types[kind] + " yet"}
            </h3>
            {q ? (
              <button onClick={() => setQ("")}>Clear search</button>
            ) : (
              <button
                className="line"
                onClick={() => ctx.show({ type: "create", title: "New file" })}
              >
                <Plus />
                Create first file
              </button>
            )}
          </div>
        )}
      </section>
      <Tips />
    </>
  );
}
function entryModal(ctx, book, row) {
  ctx.show({
    type: "entry",
    title: row ? "Edit entry" : "New entry",
    book,
    row,
  });
}
export function BookEditor({ ctx }) {
  const book = ctx.selected;
  const [q, setQ] = useState("");
  if (!book)
    return (
      <p>
        Book not found. <a href="/dashboard">Back to dashboard</a>
      </p>
    );
  const rows = ctx.entries.filter((r) => r.book === book.id);
  const filtered = rows.filter((r) => matches(r, q));
  return (
    <section className="paper stack">
      <div className="split">
        <div>
          <p>
            {types[book.kind]} / {monthLabel(book.month)}
          </p>
          <h1>{book.name}</h1>
        </div>
        <Options ctx={ctx} book={book} />
      </div>
      <div className="balances">
        {[
          ["Opening balance", peso(book.opening)],
          ["Entries", rows.length],
          ["Opening + debits − credits", peso(total(book, rows))],
        ].map(([title, v]) => (
          <div key={title}>
            <small>{title}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="split tools">
        <SearchBox value={q} set={setQ} placeholder="Search entries" />
        <button className="primary" onClick={() => entryModal(ctx, book)}>
          <Plus />
          New entry
        </button>
      </div>
      <Rows
        ctx={ctx}
        rows={filtered}
        empty={q ? "No matching entries" : "Add your first entry to this book."}
      />
    </section>
  );
}
function matches(row, q) {
  return [row.description, row.date, row.reference, row.account]
    .join(" ")
    .toLowerCase()
    .includes(q.toLowerCase().trim());
}
export function Transactions({ ctx, inbox }) {
  const [q, setQ] = useState("");
  const [book, setBook] = useState("");
  const [only, setOnly] = useState("");
  const rows = ctx.entries.filter(
    (r) =>
      (!inbox || !r.reference) &&
      (!book || String(r.book) === book) &&
      (!only || r[only]) &&
      matches(r, q),
  );
  return (
    <section className="paper stack">
      <div className="split">
        <h2>
          {inbox ? "Missing references" : "All entries"} ({rows.length})
        </h2>
        {!inbox && (
          <button
            className="primary"
            onClick={() =>
              ctx.books.length
                ? entryModal(
                    ctx,
                    ctx.books.find((b) => b.id === Number(book)) ||
                      ctx.books[0],
                  )
                : ctx.show({ type: "create", title: "Create a book first" })
            }
          >
            <Plus />
            {ctx.books.length ? "New entry" : "New file"}
          </button>
        )}
      </div>
      {inbox && (
        <p>
          Add a receipt or invoice reference to clear an item from this list.
        </p>
      )}
      <div className="filters">
        <SearchBox value={q} set={setQ} placeholder="Search entries" />
        <select
          value={book}
          aria-label="Filter by book"
          onChange={(e) => setBook(e.target.value)}
        >
          <option value="">All books</option>
          {ctx.books.map((b) => (
            <option value={b.id} key={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          value={only}
          aria-label="Filter by side"
          onChange={(e) => setOnly(e.target.value)}
        >
          <option value="">All</option>
          <option value="debit">Debit</option>
          <option value="credit">Credit</option>
        </select>
      </div>
      <Rows
        ctx={ctx}
        rows={rows}
        empty={
          q || book || only
            ? "No matching entries"
            : inbox
              ? "No missing references"
              : "Your saved entries will appear here."
        }
      />
    </section>
  );
}
function Rows({ ctx, rows, empty }) {
  if (!rows.length)
    return (
      <div className="empty">
        <Inbox />
        <h3>{empty}</h3>
      </div>
    );
  return (
    <div className="rows">
      <div className="columns labels">
        <span>Petsa</span>
        <span>Particulars</span>
        <span>Debit</span>
        <span>Credit</span>
        <span />
      </div>
      {rows.map((r) => {
        const book = ctx.books.find((b) => b.id === r.book);
        return (
          <button
            key={r.id}
            className="columns"
            onClick={() => entryModal(ctx, book, r)}
          >
            <span>{dateText(r.date + "T12:00")}</span>
            <span>
              <b>{r.description}</b>
              <small>
                {r.account} / {r.reference || "Missing reference"}
              </small>
              {!ctx.selected && <small>{book.name}</small>}
            </span>
            {["debit", "credit"].map((side) => (
              <span key={side} className={r[side] ? "money" : "dash"}>
                {r[side] ? (
                  <>
                    <em>{side} </em>
                    {peso(r[side])}
                  </>
                ) : (
                  "—"
                )}
              </span>
            ))}
            <PenLine />
          </button>
        );
      })}
    </div>
  );
}
function NewFile({ ctx }) {
  const [kind, setKind] = useState(() => {
    const k = new URLSearchParams(location.search).get("kind");
    return names.includes(k) ? k : "ledger";
  });
  const [month, setMonth] = useState(today.slice(0, 7));
  const [custom, setCustom] = useState(null);
  function submit(e) {
    e.preventDefault();
    const f = e.target.elements;
    ctx.save(
      "/books",
      "POST",
      {
        kind,
        month,
        name: f.title.value,
        opening: Math.round(Number(f.opening.value) * 100),
      },
      "",
      (d) => location.assign("/books/" + d.id),
    );
  }
  return (
    <form className="stack" onSubmit={submit}>
      <label>
        Book type
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          {names.map((k) => (
            <option key={k} value={k}>
              {types[k]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Month
        <input
          type="month"
          required
          min="1000-01"
          max="9999-12"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </label>
      <label>
        File name
        <input
          name="title"
          value={custom ?? types[kind] + " - " + monthLabel(month)}
          required
          maxLength={100}
          onChange={(e) => setCustom(e.target.value)}
        />
      </label>
      <label>
        Starting balance (₱)
        <input name="opening" type="number" step=".01" placeholder="0.00" />
      </label>
      <button className="primary" disabled={ctx.busy}>
        Create file
      </button>
    </form>
  );
}
function EntryForm({ ctx }) {
  const { row, book } = ctx.modal;
  const [selected, setSelected] = useState(book);
  const [description, setDescription] = useState(row?.description || "");
  const [account, setAccount] = useState(row?.account || "");
  const [tl, setTl] = useState(false);
  const min = selected.month + "-01";
  const end = new Date(Date.UTC(+min.slice(0, 4), +min.slice(5, 7), 0))
    .toISOString()
    .slice(0, 10);
  const hint = /delivery|courier|padala/i.test(description)
    ? [
        "Delivery expense",
        "You paid to send an order.",
        "Nagbayad ka para magpadala ng order.",
      ]
    : /benta|sale|sold/i.test(description)
      ? [
          "Sales",
          "A customer paid for a product.",
          "Nagbayad ang customer para sa produkto.",
        ]
      : /meralco|water bill|kuryente/i.test(description)
        ? [
            "Utilities",
            "This may be a utility bill.",
            "Maaaring bayarin ito sa tubig o kuryente.",
          ]
        : null;
  const url = "/books/" + selected.id + "/entries" + (row ? "/" + row.id : "");
  function submit(e) {
    e.preventDefault();
    const { side, amount, date, reference } = e.target.elements;
    const item = {
      description,
      account,
      reference: reference.value,
      date: date.value,
      debit: 0,
      credit: 0,
    };
    item[side.value] = Math.round(amount.valueAsNumber * 100);
    ctx.save(url, row ? "PUT" : "POST", item, "Entry saved");
  }
  return (
    <form onSubmit={submit} className="stack">
      {!ctx.selected && !row ? (
        <label>
          Book
          <select
            value={selected.id}
            onChange={(e) =>
              setSelected(
                ctx.books.find((b) => b.id === Number(e.target.value)),
              )
            }
          >
            {ctx.books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>{book.name}</p>
      )}
      <label>
        Date
        <input
          key={selected.id}
          type="date"
          required
          name="date"
          min={min}
          max={end}
          defaultValue={
            row?.date || (today.startsWith(selected.month) ? today : min)
          }
        />
      </label>
      <label>
        Particulars
        <input
          required
          maxLength={120}
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Delivery fee"
        />
      </label>
      {hint && (
        <div className="hint">
          <div className="split">
            <b>Kua Kip</b>
            <button type="button" onClick={() => setTl(!tl)}>
              {tl ? "English" : "Tagalog"}
            </button>
          </div>
          {hint[tl ? 2 : 1]}{" "}
          <button type="button" onClick={() => setAccount(hint[0])}>
            {tl ? "Gamitin ang" : "Use"} {hint[0]}
          </button>
        </div>
      )}
      <label>
        Account
        <input
          required
          maxLength={60}
          name="account"
          value={account}
          onChange={(e) => setAccount(e.target.value)}
        />
      </label>
      <div className="pair">
        <label>
          Side
          <select name="side" defaultValue={row?.credit ? "credit" : "debit"}>
            <option value="debit">Debit</option>
            <option value="credit">Credit</option>
          </select>
        </label>
        <label>
          Amount (₱)
          <input
            name="amount"
            type="number"
            step=".01"
            required
            min=".01"
            max="999999999.99"
            defaultValue={row ? (row.debit + row.credit) / 100 : ""}
          />
        </label>
      </div>
      <label>
        Reference (optional)
        <input
          name="reference"
          maxLength={60}
          placeholder="Leave blank for Inbox review"
          defaultValue={row?.reference}
        />
      </label>
      <button disabled={ctx.busy} className="primary">
        Save entry
      </button>
      {row && (
        <button
          type="button"
          className="danger"
          onClick={() =>
            ctx.show({
              type: "delete",
              title: "Delete entry?",
              url,
              text: row.description,
            })
          }
        >
          Delete entry
        </button>
      )}
    </form>
  );
}
export function DialogBody({ ctx }) {
  const { type, book, text, url } = ctx.modal;
  const base = "/books/" + book?.id;
  switch (type) {
    case "create":
      return <NewFile ctx={ctx} />;
    case "entry":
      return <EntryForm ctx={ctx} />;
    case "options":
      return (
        <div className="options">
          <button
            onClick={() =>
              ctx.show({ type: "rename", book, title: "Rename file" })
            }
          >
            <PenLine />
            Rename
          </button>
          <button
            disabled={ctx.busy}
            onClick={() =>
              ctx.save(base + "/duplicate", "POST", {}, "Copy created", (d) => {
                if (ctx.selected) location.assign("/books/" + d.id);
              })
            }
          >
            <Copy />
            Duplicate
          </button>
          <a href={"/api" + base + "/export/pdf"} download>
            <FileText />
            Export as PDF
          </a>
          <a href={"/api" + base + "/export/xlsx"} download>
            <FileSpreadsheet />
            Export as Excel
          </a>
          <button
            className="danger"
            onClick={() =>
              ctx.show({
                type: "delete",
                title: "Delete file?",
                text: book.name + " and all its entries",
                book,
                url: base,
              })
            }
          >
            <Trash2 />
            Delete
          </button>
        </div>
      );
    case "rename":
      return (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            ctx.save(
              base,
              "PATCH",
              { name: e.target.elements.title.value },
              "File renamed",
            );
          }}
        >
          <label>
            File name
            <input
              name="title"
              defaultValue={book.name}
              required
              maxLength={100}
            />
          </label>
          <button className="primary" disabled={ctx.busy}>
            Save name
          </button>
        </form>
      );
    case "delete":
      return (
        <>
          <p>This permanently removes {text}.</p>
          <button
            className="line danger"
            disabled={ctx.busy}
            onClick={() =>
              ctx.save(url, "DELETE", {}, "Deleted", () => {
                if (book && ctx.selected)
                  location.assign("/dashboard?kind=" + book.kind);
              })
            }
          >
            Confirm delete
          </button>
        </>
      );
    case "help":
      return (
        <>
          <p>
            Choose a book type on Home, then select New file. Open the file to
            record a debit or credit. Tap a saved entry to edit it.
          </p>
          <p>
            Inbox lists entries missing references. Use the three-dot menu on a
            book to download a PDF or Excel copy.
          </p>
          <p>
            This is a manual ledger. You are responsible for matching entries
            across books. It doesn’t file taxes or automatically post balancing
            entries.
          </p>
          <a className="primary" href="/kua-kip">
            Ask Kua Kip
          </a>
        </>
      );
  }
}
