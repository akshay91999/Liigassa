"use client";

/** Shared jsPDF helpers (player lists and squad sheets). */

async function toDataUrl(url?: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onloadend = () => resolve(r.result as string);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export interface PdfRow {
  image?: string | null;
  cells: string[];
}

/**
 * Branded A4 table: crimson frame, logo, title, photo column.
 * `head` excludes the photo column; it is added automatically.
 */
export async function downloadTablePdf(opts: { title: string; subtitle?: string; head: string[]; rows: PdfRow[]; filename: string; widths?: number[] }) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const images = await Promise.all(opts.rows.map((r) => toDataUrl(r.image)));
  const logo = await toDataUrl("/Ligassalogopng.png");

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const frame = () => {
    doc.setDrawColor(200, 16, 46);
    doc.setLineWidth(3);
    doc.rect(20, 20, W - 40, H - 40);
  };
  frame();
  if (logo) doc.addImage(logo, "PNG", W / 2 - 28, 32, 56, 56);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(200, 16, 46);
  doc.text(opts.title, W / 2, 112, { align: "center" });
  doc.setFontSize(10);
  doc.setTextColor(110);
  doc.text(opts.subtitle ?? `Generated ${new Date().toLocaleDateString("en-IN")}`, W / 2, 130, { align: "center" });

  autoTable(doc, {
    startY: 148,
    head: [["Photo", ...opts.head]],
    body: opts.rows.map((r) => ["", ...r.cells]),
    styles: { fontSize: 10, cellPadding: 6, valign: "middle", minCellHeight: 46 },
    headStyles: { fillColor: [200, 16, 46], textColor: 255, fontStyle: "bold", halign: "center" },
    alternateRowStyles: { fillColor: [248, 245, 236] },
    columnStyles: Object.fromEntries([[0, { cellWidth: 56 }], ...(opts.widths ?? []).map((w, i) => [i + 1, { cellWidth: w }])]),
    margin: { left: 32, right: 32, top: 40, bottom: 40 },
    rowPageBreak: "avoid",
    didDrawPage: () => frame(),
    didDrawCell: (d) => {
      if (d.section !== "body" || d.column.index !== 0) return;
      const img = images[d.row.index];
      if (!img) return;
      const s = Math.min(d.cell.width, d.cell.height) - 6;
      try { doc.addImage(img, d.cell.x + (d.cell.width - s) / 2, d.cell.y + 3, s, s); } catch { /* skip bad image */ }
    },
  });
  doc.save(opts.filename);
}
