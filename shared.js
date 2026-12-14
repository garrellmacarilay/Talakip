export const types = {
  ledger: "General Ledger",
  journal: "General Journal",
  receipts: "Cash Receipts",
  disb: "Cash Disbursements",
  sales: "Sales Journal",
};
export const peso = (cents) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(
    cents / 100,
  );
export const monthLabel = (month) =>
  new Date(month + "-01T12:00").toLocaleString("en-US", {
    month: "short",
    year: "numeric",
  });
export const total = (book, rows) =>
  rows.reduce((v, r) => v + r.debit - r.credit, book.opening);
