import React, { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  MessageCircle,
  Upload,
  FolderOpen,
  Send,
  ArrowLeft,
} from "lucide-react";
import Papa from "papaparse";
import { peso } from "../shared";

function readData(file, text) {
  let records;
  if (file.name.toLowerCase().endsWith(".json")) records = JSON.parse(text);
  else {
    const result = Papa.parse(text, {
      header: true,
      skipEmptyLines: "greedy",
      delimitersToGuess: [",", "\t", ";"],
    });
    if (result.errors.length)
      throw Error("Check the file columns and delimiters.");
    records = result.data;
  }
  if (!Array.isArray(records) || !records.length)
    throw Error("Select a nonempty list of entries.");
  function amount(v) {
    const clean = String(v ?? "")
      .replace(/[₱,]/g, "")
      .trim();
    if (!clean) return 0;
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(clean))
      throw Error("Use positive peso amounts with up to two decimal places.");
    return Math.round(Number(clean) * 100);
  }
  return records.map((record) => {
    const r = Object.fromEntries(
      Object.entries(record).map(([k, v]) => [k.trim().toLowerCase(), v]),
    );
    if (!("debit" in r || "credit" in r))
      throw Error("Use Debit or Credit columns with amounts in pesos.");
    return {
      description: String(
        r.particulars || r.description || r.account || "Unnamed",
      ),
      reference: String(r.reference || "").trim(),
      debit: amount(r.debit),
      credit: amount(r.credit),
    };
  });
}
function answer(question, rows) {
  if (/sale|benta/i.test(question))
    return "For a cash sale, start with Cash Receipts. Include the date, what you sold, the amount and the receipt reference. Review your account choice before saving.";
  if (/general ledger|ledger|ano ang/i.test(question))
    return "A General Ledger groups activity by account. Open a ledger file to see the opening balance, debits and credits for the month.";
  if (/tax|bir|deadline/i.test(question))
    return "I can’t verify filing dates or tax rules. Check the current BIR calendar or ask your accountant.";
  if (!rows)
    return "I can explain cash sales, the General Ledger and references. Choose a book to check its entries or see totals.";
  if (!rows.length) return "No entries to review in this book yet.";
  if (/largest|biggest|highest/i.test(question)) {
    const sorted = rows
      .filter((r) => r.credit)
      .sort((a, b) => b.credit - a.credit)
      .slice(0, 3);
    return sorted.length
      ? "Largest credits (these may include items other than expenses)\n" +
          sorted.map((r) => r.description + " — " + peso(r.credit)).join("\n")
      : "No credits in this book.";
  }
  if (/missing|error|check|reference|balance|kulang/i.test(question)) {
    const missing = rows.filter((r) => !r.reference);
    const invalid = rows.filter((r) => !!r.debit === !!r.credit);
    return (
      missing.length +
      " missing references" +
      (missing.length
        ? " (" +
          missing
            .slice(0, 3)
            .map((r) => r.description)
            .join(", ") +
          ")"
        : "") +
      ". " +
      invalid.length +
      " rows with both or neither side filled. Check your source documents before changing anything."
    );
  }
  if (/total|summar|debit|credit|magkano/i.test(question)) {
    const debit = rows.reduce((s, r) => s + r.debit, 0),
      credit = rows.reduce((s, r) => s + r.credit, 0);
    return (
      rows.length +
      " entries excluding opening balances\nDebits: " +
      peso(debit) +
      "\nCredits: " +
      peso(credit) +
      "\nDifference: " +
      peso(debit - credit)
    );
  }
  return "Try “Summarize entries”, “Check missing references” or “Largest credits”.";
}
export function Assistant({ ctx }) {
  const [mode, setMode] = useState("start");
  const [doc, setDoc] = useState(null);
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState("");
  const feed = useRef();
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [messages]);
  function chat(data) {
    setMode("chat");
    setError("");
    setDoc(data);
    setMessages([]);
  }
  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 1000000) throw Error("Choose a file under 1 MB.");
      chat({ name: file.name, rows: readData(file, await file.text()) });
    } catch (err) {
      setError(
        err instanceof SyntaxError ? "Check the JSON format." : err.message,
      );
    }
    e.target.value = "";
  }
  function send(q) {
    if (!q.trim()) return;
    setMessages([...messages, { q, a: answer(q, doc?.rows) }]);
  }
  return (
    <div className="paper stack narrow assistant">
      {mode !== "start" && (
        <button
          className="back"
          onClick={() => {
            setMode("start");
            setError("");
          }}
        >
          <ArrowLeft />
          Start over
        </button>
      )}
      {mode === "start" ? (
        <>
          <span className="spark">
            <Sparkles />
          </span>
          <h2>Kumusta! Ako si Kua Kip.</h2>
          <p>
            Use this rule-based guide to review your books. Your files stay in
            this browser.
          </p>
          <button className="choice" onClick={() => chat(null)}>
            <MessageCircle />
            <div>
              Start fresh with Kua Kip
              <small>Ask about recording a sale or using a ledger.</small>
            </div>
          </button>
          <button className="choice" onClick={() => setMode("pick")}>
            <FolderOpen />
            <div>
              Start with a document
              <small>Choose a saved book or a local file.</small>
            </div>
          </button>
        </>
      ) : mode === "pick" ? (
        <>
          <h2>Choose a document</h2>
          <label>
            <span>
              <Upload /> Open CSV, TSV, delimited TXT or JSON
            </span>
            <input
              type="file"
              accept=".csv,.tsv,.txt,.json"
              onChange={upload}
            />
          </label>
          <p>
            Use a table or a JSON array with Particulars, Reference, Debit and
            Credit. Amounts in pesos. Export PDF or Excel files to CSV first.
          </p>
          {error && <p role="alert">{error}</p>}
          {ctx.books.map((b) => (
            <button
              className="choice"
              key={b.id}
              onClick={() =>
                chat({
                  name: b.name,
                  rows: ctx.entries.filter((r) => r.book === b.id),
                })
              }
            >
              <FolderOpen />
              {b.name}
            </button>
          ))}
        </>
      ) : (
        <>
          <h2>{doc?.name || "Bookkeeping basics"}</h2>
          <div className="feed" ref={feed} aria-live="polite">
            <p>
              {doc
                ? "What would you like to check?"
                : "Kumusta! How can I help with your books?"}
            </p>
            {messages.map(({ q, a }, i) => (
              <React.Fragment key={i}>
                <p className="question">{q}</p>
                <p>{a}</p>
              </React.Fragment>
            ))}
          </div>
          <div className="actions">
            {(doc
              ? [
                  "Summarize entries",
                  "Check missing references",
                  "Largest credits",
                ]
              : [
                  "How do I record a cash sale?",
                  "What is a General Ledger?",
                  "BIR deadlines",
                ]
            ).map((s) => (
              <button className="line" key={s} onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
          <form
            className="send"
            onSubmit={(e) => {
              e.preventDefault();
              send(e.target.elements.q.value);
              e.target.reset();
            }}
          >
            <input
              name="q"
              aria-label="Message"
              placeholder="Ask Kua Kip"
              maxLength={500}
              required
            />
            <button className="primary" aria-label="Send">
              <Send />
            </button>
          </form>
        </>
      )}
    </div>
  );
}
