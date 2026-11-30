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

export interface ReportSection {
  heading: string;
  head: string[];
  rows: string[][];
  /** Rows (by index) to tint, e.g. qualifying places in a table. */
  highlight?: number[];
  note?: string;
}

/** Branded multi-section A4 report (fixtures, tables, stats). Each section is a heading + table. */
export async function downloadReportPdf(opts: { title: string; subtitle?: string; sections: ReportSection[]; filename: string; landscape?: boolean }) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const logo = await toDataUrl("/Ligassalogopng.png");
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: opts.landscape ? "landscape" : "portrait" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const frame = () => {
    doc.setDrawColor(200, 16, 46);
    doc.setLineWidth(3);
    doc.rect(20, 20, W - 40, H - 40);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Red Star Liigassa · ${opts.title}`, 32, H - 28);
    doc.text(`Page ${doc.getNumberOfPages()}`, W - 32, H - 28, { align: "right" });
  };
  if (logo) doc.addImage(logo, "PNG", W / 2 - 24, 30, 48, 48);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(200, 16, 46);
  doc.text(opts.title, W / 2, 100, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(110);
  doc.text(opts.subtitle ?? `Generated ${new Date().toLocaleString("en-IN")}`, W / 2, 116, { align: "center" });

  let y = 136;
  for (const s of opts.sections) {
    if (y > H - 120) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(20);
    doc.text(s.heading, 32, y);
    y += 8;
    autoTable(doc, {
      startY: y,
      head: [s.head],
      body: s.rows.length ? s.rows : [[{ content: "Nothing yet", colSpan: s.head.length, styles: { halign: "center", textColor: 140 } }]],
      styles: { fontSize: 9, cellPadding: 4, valign: "middle" },
      headStyles: { fillColor: [200, 16, 46], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 245, 236] },
      margin: { left: 32, right: 32, top: 40, bottom: 44 },
      didParseCell: (d) => {
        if (d.section === "body" && s.highlight?.includes(d.row.index)) d.cell.styles.fillColor = [253, 240, 200];
      },
      didDrawPage: () => frame(),
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = ((doc as any).lastAutoTable?.finalY ?? y) + 14;
    if (s.note) {
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(s.note, 32, y);
      y += 12;
    }
    y += 12;
  }
  doc.save(opts.filename);
}
