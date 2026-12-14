import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import logo from "../assets/wordmark.png";
import { initial, format, rules, guide } from "../demo";
import { InstallApp } from "./InstallApp";
const labels = ["Overview", "Transactions", "Books", "For review"];
const titles = [
  "Recent transactions",
  "All entries",
  "Cash receipts and disbursements",
  "Missing references",
];
const icons = ["grid", "arrows", "book", "check"];
function Landing() {
  const [records, setRecords] = useState(initial);
  const [current, setCurrent] = useState(0);
  const [draft, setDraft] = useState(null);
  const [status, setStatus] = useState("Sample data only");
  const demo = useRef(null),
    panel = useRef(null);
  const income = records.reduce((sum, r) => sum + Math.max(0, r.amount), 0);
  const spent = records.reduce((sum, r) => sum - Math.min(0, r.amount), 0);
  const pending = records.filter((r) => !r.ref);
  const tl = draft?.language === "tl";
  const tip = draft && guide(draft);
  useEffect(() => {
    if (draft && !panel.current.open) panel.current.showModal();
  }, [draft]);
  function select(i) {
    setCurrent(i);
    demo.current.focus({ preventScroll: true });
    demo.current.scrollIntoView({ block: "center" });
  }
  function edit(record, sale = false, tagalog = false) {
    setDraft({
      record,
      name: record?.name ?? (sale ? "Tote bag sale" : "Delivery fee"),
      amount: record ? Math.abs(record.amount) / 100 : sale ? 500 : 150,
      flow: sale || record?.amount > 0 ? "in" : "out",
      category: record?.category || "",
      ref: record?.ref || "",
      language: tagalog ? "tl" : "en",
    });
  }
  function update(fields) {
    setDraft({ ...draft, ...fields });
  }
  function submit(event) {
    event.preventDefault();
    const fields = event.target.elements;
    const item = {
      name: draft.name.trim(),
      amount:
        Math.round(fields.amount.valueAsNumber * 100) *
        (draft.flow === "in" ? 1 : -1),
      category: draft.category,
      ref: fields.reference.value.trim(),
    };
    setRecords(
      draft.record
        ? records.map((r) => (r === draft.record ? item : r))
        : [item, ...records],
    );
    setStatus(item.ref ? "Sample saved" : "Sample saved for review");
    panel.current.close();
    select(draft.record ? current : 0);
  }
  function rows(items) {
    return items.map((r, i) => (
      <button className="record" key={i} onClick={() => edit(r)}>
        <span>
          {r.name}
          <small>
            {r.category}
            {!r.ref && " (missing reference)"}
          </small>
        </span>
        <b className={r.amount > 0 ? "positive" : ""}>{format(r.amount)}</b>
      </button>
    ));
  }
  return (
    <>
      <svg hidden aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
        <symbol id="grid" viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </symbol>
        <symbol id="book" viewBox="0 0 24 24">
          <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" />
        </symbol>
        <symbol id="check" viewBox="0 0 24 24">
          <path d="M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6" />
        </symbol>
        <symbol id="arrows" viewBox="0 0 24 24">
          <path d="M3 8h17l-5-5M21 16H4l5 5" />
        </symbol>
        <symbol id="plus" viewBox="0 0 24 24">
          <path d="M12 5v14M5 12h14" />
        </symbol>
        <symbol id="calendar" viewBox="0 0 24 24">
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M3 10h18M7 3v4m10-4v4" />
        </symbol>
        <symbol id="trend" viewBox="0 0 24 24">
          <path d="m3 17 7-7 4 4 7-8m-7 0h7v7" />
        </symbol>
        <symbol id="wallet" viewBox="0 0 24 24">
          <path d="M18 7V3L5 5q-2 0-2 3v10q0 2 2 2h16V7H4M21 11h-5a2 2 0 0 0 0 5h5" />
        </symbol>
      </svg>
      <div className="examples">
        <b>Try a sample entry</b>
        <button id="sale" onClick={() => edit(null, true)}>
          Record a sale
        </button>
        <button id="tagalog" onClick={() => edit(null, false, true)}>
          Explain in Tagalog
        </button>
      </div>{" "}
      <div
        id="demo"
        ref={demo}
        aria-label="Interactive demo"
        role="region"
        tabIndex={-1}
      >
        <aside>
          <img src={logo} alt="TalaKip" width="106" height="36" />
          <div className="tabs">
            {labels.map((label, i) => (
              <button
                key={label}
                aria-pressed={current === i}
                onClick={() => setCurrent(i)}
              >
                <svg aria-hidden="true">
                  <use href={"#" + icons[i]} />
                </svg>
                {label}
              </button>
            ))}
          </div>
        </aside>
        <div className="desk">
          <div className="toolbar">
            <h2 id="view">{labels[current]}</h2>
            <span>
              <svg aria-hidden="true">
                <use href="#calendar" />
              </svg>
              June 2026
            </span>
            <button className="btn" data-add="" onClick={() => edit()}>
              <svg aria-hidden="true">
                <use href="#plus" />
              </svg>
              Add entry
            </button>
          </div>
          <div id="totals" hidden={current !== 0}>
            <div>
              <span>
                <svg aria-hidden="true">
                  <use href="#trend" />
                </svg>
                Cash in
              </span>
              <strong>{format(income)}</strong>
            </div>
            <div>
              <span>
                <svg aria-hidden="true">
                  <use href="#trend" />
                </svg>
                Cash out
              </span>
              <strong>{format(spent)}</strong>
            </div>
            <div>
              <span>
                <svg aria-hidden="true">
                  <use href="#wallet" />
                </svg>
                Net cash flow
              </span>
              <strong>{format(income - spent)}</strong>
            </div>
          </div>
          <div className="row">
            <h3 id="listTitle">{titles[current]}</h3>
            <button
              id="all"
              hidden={current !== 0}
              onClick={() => setCurrent(1)}
            >
              View all
            </button>
          </div>
          <div id="entries">
            {current === 2 ? (
              <>
                <h4>Cash receipts</h4>
                {rows(records.filter((r) => r.amount > 0))}
                <h4>Cash disbursements</h4>
                {rows(records.filter((r) => r.amount < 0))}
              </>
            ) : current === 3 ? (
              pending.length ? (
                rows(pending)
              ) : (
                "Every entry has a reference."
              )
            ) : (
              rows(current === 0 ? records.slice(0, 2) : records)
            )}
          </div>
          <div className="row status">
            <span role="status">{status}</span>
            <button
              id="reset"
              onClick={() => {
                setRecords(initial());
                setStatus("Sample data only");
                setCurrent(0);
              }}
            >
              Reset demo
            </button>
          </div>
          <noscript>Enable JavaScript to try the sample ledger.</noscript>
        </div>
      </div>
      {draft && (
        <dialog
          ref={panel}
          onClose={() => setDraft(null)}
          id="editor"
          aria-labelledby="editTitle"
        >
          <form id="entry" onSubmit={submit}>
            <div className="row">
              <h2 id="editTitle">
                {draft.record ? "Edit" : "Add"} sample entry
              </h2>
              <button
                type="button"
                id="close"
                onClick={() => panel.current.close()}
                aria-label="Close"
              >
                <svg viewBox="0 0 24 24">
                  <path d="m5 5 14 14M5 19 19 5" />
                </svg>
              </button>
            </div>
            <p>Use sample details. Refreshing clears your changes.</p>
            <label>
              Description
              <input
                name="description"
                value={draft.name}
                onChange={(e) => update({ name: e.target.value, category: "" })}
                required
                maxLength="60"
                pattern=".*\S.*"
                autoFocus
              />
            </label>
            <div className="pair">
              <label>
                Cash flow
                <select
                  name="flow"
                  value={draft.flow}
                  onChange={(e) =>
                    update({ flow: e.target.value, category: "" })
                  }
                >
                  <option value="out">Cash out</option>
                  <option value="in">Cash in</option>
                </select>
              </label>
              <label>
                Amount (₱)
                <input
                  name="amount"
                  defaultValue={draft.amount}
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="9999999"
                  required
                />
              </label>
            </div>
            <div className="coach">
              <div className="row">
                <b>TalaKip tip</b>
                <select
                  name="language"
                  value={draft.language}
                  onChange={(e) => update({ language: e.target.value })}
                  aria-label="Tip language"
                >
                  <option value="en">English</option>
                  <option value="tl">Tagalog</option>
                </select>
              </div>
              <p id="hint" lang={draft.language} aria-live="polite">
                {tip
                  ? rules[tip][Number(tl)]
                  : tl
                    ? "Piliin ang kategoryang akma sa tala mo."
                    : "Choose the category that fits your entry."}
              </p>
              <button
                type="button"
                id="accept"
                hidden={!tip}
                onClick={() => update({ category: tip })}
              >
                {tl ? "Gamitin ang " : "Use "}
                {tip}
              </button>
            </div>
            <label>
              Category
              <select
                name="category"
                value={draft.category}
                onChange={(e) => update({ category: e.target.value })}
                required
              >
                <option value="">Choose a category</option>
                <option>Delivery expense</option>
                <option>Supplies</option>
                <option>Sales</option>
                <option>Other</option>
              </select>
            </label>
            <label>
              Reference (optional)
              <input
                name="reference"
                defaultValue={draft.ref}
                maxLength="32"
                placeholder="Leave blank to flag for review"
              />
            </label>
            <button className="btn">Save sample entry</button>
          </form>
        </dialog>
      )}
    </>
  );
}
const root = document.getElementById("landing");
if (root) createRoot(root).render(<Landing />);

createRoot(document.getElementById("install")).render(
  <InstallApp className="install-link" />,
);
