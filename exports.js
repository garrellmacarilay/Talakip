import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { total } from "./shared.js";
const columns = [
  "Date",
  "Particulars",
  "Account",
  "Reference",
  "Debit",
  "Credit",
];
const values = (r) => [
  r.date,
  r.description,
  r.account,
  r.reference,
  r.debit / 100,
  r.credit / 100,
];
export async function exportFile(format, book, entries) {
  const end = total(book, entries) / 100;
  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("TalaKip");
    sheet.columns = [16, 40, 24, 22, 18, 18].map((width) => ({ width }));
    sheet.addRow([book.name]);
    sheet.addRow(["Opening (PHP)", book.opening / 100]);
    sheet.addRow(columns).font = { bold: true };
    for (const row of entries)
      sheet.addRow(values(row)).alignment = { wrapText: true };
    sheet.addRow(["Closing (PHP)", end]);
    for (const n of [5, 6]) sheet.getColumn(n).numFmt = "#,##0.00";
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36 });
  const chunks = [];
  const done = new Promise((resolve, reject) => {
    doc
      .on("data", (b) => chunks.push(b))
      .on("end", () => resolve(Buffer.concat(chunks)))
      .on("error", reject);
  });
  doc.font("node_modules/@fontsource/inter/files/inter-latin-400-normal.woff");
  doc.fontSize(16).text(book.name);
  doc
    .fontSize(11)
    .text(
      book.month +
        "     Opening: PHP " +
        (book.opening / 100).toFixed(2) +
        "     Closing: PHP " +
        end.toFixed(2),
    )
    .moveDown();
  const widths = [78, 220, 130, 130, 102, 102];
  doc.fontSize(10);
  function line(cells) {
    const height =
      Math.max(
        ...cells.map((cell, i) =>
          doc.heightOfString(cell, { width: widths[i] - 8 }),
        ),
      ) + 14;
    if (doc.y + height > 550) {
      doc.addPage();
      line(columns);
    }
    const y = doc.y;
    let x = 36;
    cells.forEach((cell, i) => {
      doc.text(cell, x, y, {
        width: widths[i] - 8,
        align: i > 3 ? "right" : "left",
      });
      x += widths[i];
    });
    doc
      .moveTo(36, y + height - 7)
      .lineTo(x, y + height - 7)
      .stroke("#d0d7e3");
    doc.y = y + height;
  }
  line(columns);
  for (const row of entries)
    line(values(row).map((v) => (typeof v === "number" ? v.toFixed(2) : v)));
  doc.end();
  return done;
}
