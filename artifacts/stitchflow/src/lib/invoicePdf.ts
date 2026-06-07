import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format, parseISO } from "date-fns";
import type { Invoice } from "@workspace/api-client-react";

const NAVY = [28, 43, 74] as const;
const GOLD = [200, 150, 62] as const;
const LINEN = [248, 246, 243] as const;
const LIGHT_GRAY = [240, 240, 240] as const;
const MID_GRAY = [120, 120, 120] as const;
const DARK = [30, 30, 30] as const;

function setFill(doc: jsPDF, rgb: readonly [number, number, number]) {
  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
}
function setDraw(doc: jsPDF, rgb: readonly [number, number, number]) {
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
}
function setFont(doc: jsPDF, rgb: readonly [number, number, number]) {
  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
}

export function generateInvoicePdf(invoice: Invoice, shopName = "StitchFlow") {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pw = doc.internal.pageSize.getWidth();

  let y = 0;

  setFill(doc, NAVY);
  doc.rect(0, 0, pw, 34, "F");

  setFont(doc, [255, 255, 255]);
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text(shopName, 14, 14);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  setFont(doc, [200, 210, 230]);
  doc.text("TAX INVOICE", 14, 21);

  setFont(doc, GOLD as unknown as [number, number, number]);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text(invoice.invoiceNumber, pw - 14, 14, { align: "right" });

  const statusLabel = invoice.status.toUpperCase();
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  setFont(doc, [255, 255, 255]);
  doc.text(statusLabel, pw - 14, 22, { align: "right" });

  y = 44;

  setFill(doc, LINEN);
  doc.rect(14, y - 6, (pw - 28) / 2 - 4, 28, "F");
  setFont(doc, MID_GRAY);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.text("BILL TO", 18, y - 0.5);

  setFont(doc, DARK);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(invoice.customerName, 18, y + 6);

  y = y + 22;

  const boxX = (pw - 28) / 2 + 18;
  const boxW = (pw - 28) / 2 + 4;
  y = 38;

  setFill(doc, LINEN);
  doc.rect(boxX, y, boxW, 28, "F");

  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  setFont(doc, MID_GRAY);
  doc.text("INVOICE DATE", boxX + 4, y + 6);
  doc.setFont("helvetica", "normal");
  setFont(doc, DARK);
  doc.setFontSize(9);
  doc.text(format(parseISO(invoice.createdAt), "dd MMM yyyy"), boxX + 4, y + 12);

  if (invoice.dueDate) {
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    setFont(doc, MID_GRAY);
    doc.text("DUE DATE", boxX + 4, y + 20);
    doc.setFont("helvetica", "normal");
    setFont(doc, DARK);
    doc.setFontSize(9);
    doc.text(format(parseISO(invoice.dueDate), "dd MMM yyyy"), boxX + 4, y + 26);
  }

  y = 72;

  const columns = ["Description", "Qty", "Unit Price (₹)", "Amount (₹)"];
  const rows = (invoice.items ?? []).map(item => [
    item.description,
    String(item.quantity),
    item.unitPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 }),
    item.total.toLocaleString("en-IN", { minimumFractionDigits: 2 }),
  ]);

  autoTable(doc, {
    startY: y,
    head: [columns],
    body: rows,
    margin: { left: 14, right: 14 },
    styles: {
      fontSize: 9,
      cellPadding: 4,
      textColor: DARK as unknown as [number, number, number],
    },
    headStyles: {
      fillColor: NAVY as unknown as [number, number, number],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: "bold",
      halign: "left",
    },
    columnStyles: {
      1: { halign: "center" },
      2: { halign: "right" },
      3: { halign: "right" },
    },
    alternateRowStyles: {
      fillColor: [250, 249, 247],
    },
    tableLineColor: LIGHT_GRAY as unknown as [number, number, number],
    tableLineWidth: 0.2,
  });

  const tableEndY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  y = tableEndY + 6;

  const summaryX = pw / 2 + 10;
  const labelX = summaryX;
  const valueX = pw - 14;

  const summaryRow = (label: string, value: string, bold = false, highlight = false) => {
    if (highlight) {
      setFill(doc, NAVY);
      doc.rect(summaryX - 2, y - 5, pw - summaryX - 12, 10, "F");
      setFont(doc, [255, 255, 255]);
    } else {
      setFont(doc, bold ? DARK : MID_GRAY);
    }
    doc.setFontSize(9);
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.text(label, labelX, y);
    doc.text(value, valueX, y, { align: "right" });
    y += 8;
  };

  summaryRow("Subtotal", `₹${invoice.subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`);
  if ((invoice.discount ?? 0) > 0) {
    summaryRow("Discount", `-₹${(invoice.discount ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`);
  }
  if ((invoice.gstAmount ?? 0) > 0) {
    summaryRow("GST", `₹${(invoice.gstAmount ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`);
  }

  setDraw(doc, LIGHT_GRAY);
  doc.setLineWidth(0.3);
  doc.line(summaryX - 2, y - 3, pw - 14, y - 3);

  summaryRow("Total", `₹${invoice.total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, true, true);

  if (invoice.paidAmount > 0) {
    setFont(doc, MID_GRAY);
    summaryRow("Paid", `₹${invoice.paidAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`);
  }
  if (invoice.dueAmount > 0) {
    setFont(doc, [180, 100, 0]);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Balance Due", labelX, y);
    doc.text(`₹${invoice.dueAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, valueX, y, { align: "right" });
    y += 8;
  }

  if ((invoice.payments ?? []).length > 0) {
    y += 4;
    setFont(doc, MID_GRAY);
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.text("PAYMENT HISTORY", 14, y);
    y += 5;

    for (const p of invoice.payments ?? []) {
      setFont(doc, DARK);
      doc.setFontSize(8.5);
      doc.setFont("helvetica", "normal");
      const modeLabel = p.paymentMode.replace("_", " ").replace(/\b\w/g, c => c.toUpperCase());
      const dateLabel = format(parseISO(p.createdAt), "dd MMM yyyy");
      const ref = p.reference ? ` · Ref: ${p.reference}` : "";
      doc.text(`${modeLabel} — ${dateLabel}${ref}`, 14, y);
      setFont(doc, [34, 139, 34]);
      doc.setFont("helvetica", "bold");
      doc.text(`+₹${p.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, pw - 14, y, { align: "right" });
      y += 6;
    }
  }

  if (invoice.notes) {
    y += 4;
    setFont(doc, MID_GRAY);
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.text("NOTES", 14, y);
    y += 5;
    setFont(doc, DARK);
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(invoice.notes, pw - 28) as string[];
    doc.text(lines, 14, y);
    y += lines.length * 5 + 2;
  }

  const pageH = doc.internal.pageSize.getHeight();
  setFill(doc, NAVY);
  doc.rect(0, pageH - 14, pw, 14, "F");
  setFont(doc, [150, 160, 185]);
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "normal");
  doc.text("Thank you for your business!", pw / 2, pageH - 5, { align: "center" });

  doc.save(`${invoice.invoiceNumber}.pdf`);
}
