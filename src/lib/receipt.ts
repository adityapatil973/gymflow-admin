import jsPDF from "jspdf";
import { formatCurrency, formatDate } from "./format";

interface ReceiptData {
  receiptId: string;
  memberName: string;
  memberEmail?: string | null;
  planName?: string | null;
  amount: number;
  paymentDate: string;
  status: string;
}

export function downloadReceipt(d: ReceiptData) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(132, 204, 22);
  doc.rect(0, 0, w, 80, "F");
  doc.setTextColor(10, 20, 10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.text("IronDesk", 40, 50);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Gym Management • Payment Receipt", 40, 66);

  // Body
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(11);
  let y = 120;
  const row = (label: string, value: string) => {
    doc.setFont("helvetica", "bold"); doc.text(label, 40, y);
    doc.setFont("helvetica", "normal"); doc.text(value, 200, y);
    y += 22;
  };
  row("Receipt ID", d.receiptId.slice(0, 8).toUpperCase());
  row("Date", formatDate(d.paymentDate));
  row("Member", d.memberName);
  if (d.memberEmail) row("Email", d.memberEmail);
  if (d.planName) row("Plan", d.planName);
  row("Status", d.status.toUpperCase());

  // Amount block
  y += 14;
  doc.setDrawColor(220, 220, 220);
  doc.line(40, y, w - 40, y); y += 24;
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Total Paid", 40, y);
  doc.setTextColor(132, 150, 22);
  doc.setFontSize(20);
  const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(d.amount);
  doc.text(`Rs. ${inr}`, w - 40, y, { align: "right" });

  // Footer
  doc.setTextColor(140, 140, 140);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Thank you for training with us. Keep pushing! 💪", 40, 780);

  doc.save(`receipt-${d.receiptId.slice(0, 8)}.pdf`);
}
