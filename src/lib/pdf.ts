"use client";

/**
 * Branded PDF kit: every download looks like the site — night-black pages, a crumpled crimson
 * header with a torn edge, titles on torn grid-paper strips in the site's own poster fonts,
 * gold accents and crests/photos in the tables. Headings are drawn on a canvas with the fonts
 * the page already loaded, then placed as images; tables use jspdf-autotable.
 */
import type { jsPDF as JsPDF } from "jspdf";
import { cld } from "@/lib/img";

type RGB = [number, number, number];
export const PDF_COLORS = {
  ink: [11, 11, 11] as RGB,
  ink2: [19, 19, 19] as RGB,
  ink3: [27, 27, 27] as RGB,
  line: [44, 44, 44] as RGB,
  cream: [255, 244, 214] as RGB,
  muted: [150, 142, 124] as RGB,
  gold: [233, 185, 73] as RGB,
  crimson: [200, 16, 46] as RGB,
  green: [47, 209, 138] as RGB,
};
const C = PDF_COLORS;
const SITE = "liigassa.online";

/** Money for PDFs: the built-in PDF fonts have no rupee glyph. */
export const pdfInr = (n?: number | null) => (n == null ? "—" : `Rs ${n.toLocaleString("en-IN")}`);

function star(doc: JsPDF, cx: number, cy: number, r: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  doc.lines(pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]), pts[0][0], pts[0][1], [1, 1], "F", true);
}

/* ───────────────────────── images ───────────────────────── */

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Small square PNG of any image (crest, player photo), letterboxed, so PDFs stay light. */
export async function thumb(url: string | null | undefined, px = 160): Promise<string | null> {
  if (!url) return null;
  const img = await loadImage(cld(url, px * 2));
  if (!img) return null;
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const ctx = c.getContext("2d")!;
  const k = Math.min(px / img.naturalWidth, px / img.naturalHeight);
  const w = img.naturalWidth * k, h = img.naturalHeight * k;
  ctx.drawImage(img, (px - w) / 2, px - h, w, h); // bottom-aligned: cut-outs stand on the edge
  try { return c.toDataURL("image/png"); } catch { return null; } // tainted canvas → skip
}

/* ───────────────────── canvas art in the site's fonts ───────────────────── */

function fontVar(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}
async function fonts() {
  await document.fonts.ready;
  const f = {
    dirt: fontVar("--font-dirt", "Impact, sans-serif"),
    anton: fontVar("--font-anton", "Impact, sans-serif"),
    oswald: fontVar("--font-oswald", "Arial Narrow, sans-serif"),
  };
  await Promise.all([`64px ${f.dirt}`, `64px ${f.anton}`, `600 32px ${f.oswald}`].map((s) => document.fonts.load(s).catch(() => {})));
  return f;
}

/** Deterministic pseudo-random, so torn edges look the same on every page. */
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** A rectangle with ragged (torn) top and bottom edges. */
function tornPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, jag: number, seed: number) {
  const r = rng(seed);
  const step = Math.max(10, jag * 1.6);
  ctx.beginPath();
  ctx.moveTo(x, y + r() * jag);
  for (let i = x; i <= x + w; i += step) ctx.lineTo(i, y + r() * jag);
  ctx.lineTo(x + w, y + h - r() * jag);
  for (let i = x + w; i >= x; i -= step) ctx.lineTo(i, y + h - r() * jag);
  ctx.closePath();
}

function gridPaper(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, jag: number) {
  ctx.save();
  tornPath(ctx, x, y, w, h, jag, seed);
  ctx.shadowColor = "rgba(0,0,0,.45)";
  ctx.shadowBlur = jag * 2;
  ctx.shadowOffsetY = jag * 0.6;
  ctx.fillStyle = "#f4ecd6";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.clip();
  ctx.strokeStyle = "rgba(60,50,30,.10)";
  ctx.lineWidth = 1;
  const g = Math.max(8, h / 7);
  for (let gx = x; gx < x + w; gx += g) { ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
  for (let gy = y; gy < y + h; gy += g) { ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke(); }
  ctx.restore();
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, amount = 1800) {
  const r = rng(seed);
  for (let i = 0; i < amount; i++) {
    ctx.fillStyle = r() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.10)";
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

function fitText(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, maxW: number, start: number) {
  let px = start;
  ctx.font = font(px);
  while (ctx.measureText(text).width > maxW && px > 10) { px -= 2; ctx.font = font(px); }
  return px;
}

function spaced(ctx: CanvasRenderingContext2D, px: number) {
  if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`;
}

const PX = 4; // canvas pixels per PDF point

/** Big first-page header: crumpled crimson band with torn edge, logo, eyebrow, title strip, subtitle. */
async function headerArt(o: { widthPt: number; title: string; eyebrow: string; subtitle: string; crest?: string | null }) {
  const f = await fonts();
  const W = o.widthPt * PX, H = 150 * PX;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;

  // crimson panel with a torn bottom edge
  ctx.save();
  const r = rng(7);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H - 26 * PX);
  for (let x = W; x >= 0; x -= 14 * PX) ctx.lineTo(x, H - 26 * PX + r() * 16 * PX);
  ctx.lineTo(0, H - 20 * PX);
  ctx.closePath();
  const g = ctx.createRadialGradient(W * 0.25, H * 0.2, 0, W * 0.25, H * 0.2, W * 0.9);
  g.addColorStop(0, "#d8283f"); g.addColorStop(1, "#5a0512");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  grain(ctx, W, H, 11, 2600);
  // diagonal crease lines for the crumpled look
  ctx.strokeStyle = "rgba(255,255,255,.06)"; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(r() * W, 0); ctx.lineTo(r() * W, H); ctx.stroke(); }
  ctx.restore();

  // logo or team crest
  const logo = await loadImage(o.crest || "/Ligassalogopng.png");
  const L = 78 * PX;
  if (logo) {
    const k = Math.min(L / logo.naturalWidth, L / logo.naturalHeight);
    ctx.drawImage(logo, 26 * PX + (L - logo.naturalWidth * k) / 2, 20 * PX, logo.naturalWidth * k, logo.naturalHeight * k);
  }

  const x0 = 120 * PX;
  // eyebrow
  ctx.fillStyle = "#e9b949";
  ctx.font = `600 ${8 * PX}px ${f.oswald}`;
  spaced(ctx, 2.2 * PX);
  ctx.fillText(o.eyebrow.toUpperCase(), x0, 30 * PX);
  spaced(ctx, 0);

  // title on a torn grid-paper strip
  const maxW = W - x0 - 26 * PX;
  const px = fitText(ctx, o.title.toUpperCase(), (p) => `${p}px ${f.dirt}`, maxW - 28 * PX, 30 * PX);
  const tw = ctx.measureText(o.title.toUpperCase()).width;
  const sh = px * 1.45;
  ctx.save();
  ctx.translate(x0, 40 * PX);
  ctx.rotate(-0.012);
  gridPaper(ctx, 0, 0, tw + 28 * PX, sh, 3, 3 * PX);
  ctx.fillStyle = "#121212";
  ctx.textBaseline = "middle";
  ctx.fillText(o.title.toUpperCase(), 14 * PX, sh / 2 + px * 0.05);
  ctx.restore();

  // subtitle
  ctx.fillStyle = "#fff4d6";
  ctx.textBaseline = "alphabetic";
  ctx.font = `500 ${9.5 * PX}px ${f.oswald}`;
  spaced(ctx, 1.2 * PX);
  ctx.fillText(o.subtitle.toUpperCase(), x0, 40 * PX + sh + 18 * PX);
  spaced(ctx, 0);
  return { data: c.toDataURL("image/png"), h: 150 };
}

/** Slim header for continuation pages. */
async function slimArt(widthPt: number, title: string) {
  const f = await fonts();
  const W = widthPt * PX, H = 40 * PX;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const r = rng(5);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H - 8 * PX);
  for (let x = W; x >= 0; x -= 12 * PX) ctx.lineTo(x, H - 8 * PX + r() * 6 * PX);
  ctx.closePath();
  ctx.fillStyle = "#a10d26";
  ctx.fill();
  const logo = await loadImage("/Ligassalogopng.png");
  if (logo) ctx.drawImage(logo, 26 * PX, 5 * PX, 24 * PX, 24 * PX);
  ctx.fillStyle = "#fff4d6";
  ctx.font = `${13 * PX}px ${f.anton}`;
  spaced(ctx, 1 * PX);
  ctx.fillText(title.toUpperCase(), 58 * PX, 22 * PX);
  ctx.fillStyle = "#e9b949";
  ctx.font = `600 ${7 * PX}px ${f.oswald}`;
  spaced(ctx, 2 * PX);
  const t = "★ RED STAR LIIGASSA";
  ctx.fillText(t, W - 26 * PX - ctx.measureText(t).width, 21 * PX);
  return { data: c.toDataURL("image/png"), h: 40 };
}

/** Section heading: torn grid-paper strip with a gold star rule. */
async function ribbonArt(text: string, seed: number) {
  const f = await fonts();
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const px = 15 * PX;
  ctx.font = `${px}px ${f.anton}`;
  spaced(ctx, 0.8 * PX);
  const tw = ctx.measureText(text.toUpperCase()).width;
  const w = tw + 30 * PX, h = 26 * PX;
  c.width = w + 8 * PX; c.height = h + 8 * PX;
  ctx.font = `${px}px ${f.anton}`;
  spaced(ctx, 0.8 * PX);
  gridPaper(ctx, 2 * PX, 2 * PX, w, h, seed, 2.2 * PX);
  ctx.fillStyle = "#c8102e";
  ctx.font = `${9 * PX}px ${f.anton}`;
  ctx.fillText("★", 9 * PX, 2 * PX + h / 2 + 3 * PX);
  ctx.fillStyle = "#121212";
  ctx.font = `${px}px ${f.anton}`;
  ctx.textBaseline = "middle";
  ctx.fillText(text.toUpperCase(), 21 * PX, 2 * PX + h / 2 + 0.5 * PX);
  return { data: c.toDataURL("image/png"), w: c.width / PX, h: c.height / PX };
}

/* ───────────────────────── document ───────────────────────── */

export interface Report {
  doc: JsPDF;
  W: number;
  H: number;
  y: number;
  /** Top margin on continuation pages (below the slim header). */
  top: number;
  margin: number;
  newPage: () => void;
  ensure: (space: number) => void;
}

/** Start a branded PDF: black page, big header. Continuation pages get the slim header automatically. */
export async function startReport(o: { title: string; eyebrow?: string; subtitle?: string; landscape?: boolean; crest?: string | null }): Promise<Report> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: o.landscape ? "landscape" : "portrait", compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const margin = 28;
  const [big, slim] = await Promise.all([
    headerArt({
      widthPt: W,
      title: o.title,
      eyebrow: o.eyebrow ?? "★ ★ ★  Red Star Liigassa · Anthoor Football League",
      subtitle: o.subtitle ?? `Generated ${new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`,
      crest: o.crest,
    }),
    slimArt(W, o.title),
  ]);
  const painted = new Set<number>();
  const paint = () => {
    const n = doc.getNumberOfPages();
    if (painted.has(n)) return;
    painted.add(n);
    doc.setFillColor(...C.ink);
    doc.rect(0, 0, W, H, "F");
    if (n === 1) doc.addImage(big.data, "PNG", 0, 0, W, big.h);
    else doc.addImage(slim.data, "PNG", 0, 0, W, slim.h);
  };
  paint();
  const rep: Report = {
    doc, W, H, margin, y: big.h + 8, top: slim.h + 14,
    newPage: () => { doc.addPage(); paint(); rep.y = rep.top; },
    ensure: (space) => { if (rep.y + space > H - 46) rep.newPage(); },
  };
  (rep as Report & { paint: () => void }).paint = paint;
  return rep;
}

let ribbonSeed = 20;
/** Section heading strip. */
export async function heading(r: Report, text: string, note?: string) {
  r.ensure(90);
  const art = await ribbonArt(text, ribbonSeed++);
  r.doc.addImage(art.data, "PNG", r.margin - 2, r.y, art.w, art.h);
  if (note) {
    r.doc.setFont("helvetica", "normal");
    r.doc.setFontSize(8);
    r.doc.setTextColor(...C.muted);
    r.doc.text(note, r.margin + art.w + 8, r.y + art.h / 2 + 3);
  }
  r.y += art.h + 6;
}

export interface TableOpts {
  head: string[];
  rows: (string | number)[][];
  /** Column → one image per row (crest or photo), drawn as a square in that column. */
  images?: Record<number, (string | null)[]>;
  /** Columns shown bold gold (points, scores, totals). */
  gold?: number[];
  /** Column holding a form string like "W D L W", drawn as coloured dots. */
  form?: number;
  /** Rows with a gold bar on the left (e.g. qualifying places). */
  highlight?: number[];
  widths?: Record<number, number>;
  align?: Record<number, "left" | "center" | "right">;
  empty?: string;
  fontSize?: number;
}

/** A dark table in the site's style. */
export async function table(r: Report, t: TableOpts) {
  const { default: autoTable } = await import("jspdf-autotable");
  const imgCols = new Set(Object.keys(t.images ?? {}).map(Number));
  const paint = (r as Report & { paint: () => void }).paint;
  const body = t.rows.length ? t.rows.map((row) => row.map(String)) : [[{ content: t.empty ?? "Nothing here yet", colSpan: t.head.length, styles: { halign: "center" as const, textColor: C.muted } }]];
  autoTable(r.doc, {
    startY: r.y,
    head: [t.head.map((h) => h.toUpperCase())],
    body,
    theme: "plain",
    margin: { left: r.margin, right: r.margin, top: r.top, bottom: 46 },
    styles: { font: "helvetica", fontSize: t.fontSize ?? 9, textColor: C.cream, fillColor: C.ink2, cellPadding: { top: 5, bottom: 5, left: 6, right: 6 }, valign: "middle", lineColor: C.line, lineWidth: { bottom: 0.4 } },
    headStyles: { fillColor: C.crimson, textColor: C.cream, fontStyle: "bold", fontSize: 7.5, cellPadding: { top: 6, bottom: 6, left: 6, right: 6 } },
    alternateRowStyles: { fillColor: C.ink3 },
    columnStyles: Object.fromEntries(t.head.map((_, i) => [i, {
      ...(t.widths?.[i] ? { cellWidth: t.widths[i] } : imgCols.has(i) ? { cellWidth: 26 } : {}),
      ...(t.align?.[i] ? { halign: t.align[i] } : {}),
      ...(t.gold?.includes(i) ? { textColor: C.gold, fontStyle: "bold" as const } : {}),
    }])),
    rowPageBreak: "avoid",
    showHead: "everyPage",
    willDrawPage: () => paint(),
    didParseCell: (d) => {
      if (d.section !== "body") return;
      if (imgCols.has(d.column.index) || d.column.index === t.form) d.cell.text = [];
      if (imgCols.size) d.cell.styles.minCellHeight = 24;
    },
    didDrawCell: (d) => {
      if (d.section !== "body") return;
      const i = d.row.index;
      if (d.column.index === 0 && t.highlight?.includes(i)) {
        r.doc.setFillColor(...C.gold);
        r.doc.rect(d.cell.x, d.cell.y, 2.2, d.cell.height, "F");
      }
      if (imgCols.has(d.column.index)) {
        const src = t.images![d.column.index][i];
        if (!src) return;
        const s = Math.min(d.cell.width, d.cell.height) - 4;
        try { r.doc.addImage(src, "PNG", d.cell.x + (d.cell.width - s) / 2, d.cell.y + (d.cell.height - s) / 2, s, s); } catch { /* skip */ }
      }
      if (d.column.index === t.form) {
        const marks = String(t.rows[i]?.[t.form] ?? "").split(/\s+/).filter(Boolean).slice(-5);
        let x = d.cell.x + 6;
        const cy = d.cell.y + d.cell.height / 2;
        for (const m of marks) {
          r.doc.setFillColor(...(m === "W" ? C.green : m === "L" ? C.crimson : C.muted));
          r.doc.circle(x + 3.5, cy, 3.5, "F");
          r.doc.setFontSize(5);
          r.doc.setTextColor(...C.ink);
          r.doc.text(m, x + 3.5, cy + 1.8, { align: "center" });
          x += 10;
        }
      }
    },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  r.y = ((r.doc as any).lastAutoTable?.finalY ?? r.y) + 18;
}

/** Footer on every page, then save. */
export function finish(r: Report, filename: string) {
  const { doc, W, H } = r;
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(...C.gold);
    doc.setLineWidth(0.6);
    doc.line(r.margin, H - 30, W - r.margin, H - 30);
    doc.setFillColor(...C.gold);
    for (let k = 0; k < 3; k++) star(doc, r.margin + 3 + k * 8, H - 20.5, 3);
    doc.setFontSize(7);
    doc.setTextColor(...C.muted);
    doc.setFont("helvetica", "normal");
    doc.text(`RED STAR LIIGASSA  ·  ANTHOOR FOOTBALL LEAGUE  ·  ${SITE.toUpperCase()}`, r.margin + 26, H - 18);
    doc.setTextColor(...C.cream);
    doc.setFont("helvetica", "bold");
    doc.text(`PAGE ${String(i).padStart(2, "0")} / ${String(n).padStart(2, "0")}`, W - r.margin, H - 18, { align: "right" });
  }
  doc.save(filename);
}

/* ───────────────────────── generic report ───────────────────────── */

export interface ReportSection extends Omit<TableOpts, "rows"> {
  heading: string;
  rows: (string | number)[][];
  note?: string;
}

/** Multi-section report (fixtures, tables, stats): each section is a heading strip + dark table. */
export async function downloadReportPdf(o: { title: string; subtitle?: string; sections: ReportSection[]; filename: string; landscape?: boolean }) {
  const r = await startReport({ title: o.title, subtitle: o.subtitle, landscape: o.landscape });
  for (const s of o.sections) {
    await heading(r, s.heading, s.note);
    await table(r, s);
  }
  finish(r, o.filename);
}

/* ───────────────────────── auction-card PDF ───────────────────────── */

export interface CardsPdfItem {
  card: string; // JPEG data URL of the rendered auction card
  cells: string[]; // index row
}

/** Player list as auction cards, two per A4 page, with an index table at the end. */
export async function downloadCardsPdf(o: { title: string; subtitle: string; eyebrow?: string; crest?: string | null; items: CardsPdfItem[]; indexHead: string[]; filename: string }) {
  const r = await startReport({ title: o.title, subtitle: o.subtitle, eyebrow: o.eyebrow, crest: o.crest });
  const cw = r.W - r.margin * 2;
  const ch = cw * (9 / 16);
  for (const it of o.items) {
    r.ensure(ch + 12);
    r.doc.addImage(it.card, "JPEG", r.margin, r.y, cw, ch, undefined, "FAST");
    r.y += ch + 14;
  }
  if (o.items.length) {
    r.newPage();
    await heading(r, "Index", `${o.items.length} players`);
    await table(r, { head: ["#", ...o.indexHead], rows: o.items.map((it, i) => [String(i + 1), ...it.cells]), align: { 0: "center" }, widths: { 0: 26 } });
  }
  finish(r, o.filename);
}

/* ───────────────────────── legacy table PDF (kept for other callers) ───────────────────────── */

export interface PdfRow { image?: string | null; cells: string[] }

/** Table with a photo column, in the branded style. */
export async function downloadTablePdf(o: { title: string; subtitle?: string; head: string[]; rows: PdfRow[]; filename: string }) {
  const r = await startReport({ title: o.title, subtitle: o.subtitle });
  const photos = await Promise.all(o.rows.map((x) => thumb(x.image, 120)));
  await table(r, { head: ["", ...o.head], rows: o.rows.map((x) => ["", ...x.cells]), images: { 0: photos } });
  finish(r, o.filename);
}
