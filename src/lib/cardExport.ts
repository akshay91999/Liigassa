"use client";


/** Renders a card element to a 2000px-wide PNG data URL. */
export async function cardToPng(el: HTMLElement): Promise<string> {
  await document.fonts.ready;
  const ratio = 2000 / el.getBoundingClientRect().width;
  const { toPng } = await import("html-to-image");
  return toPng(el, { pixelRatio: ratio, cacheBust: true });
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

export function cardFilename(regNo: string | null | undefined, name: string) {
  return `${regNo ?? "LG"}-${name.trim().replace(/\s+/g, "-").toLowerCase()}.png`;
}

/** Exports many cards into one ZIP (admin bulk download for WhatsApp/Instagram). */
export async function cardsToZip(items: { el: HTMLElement; filename: string }[], onProgress?: (done: number) => void) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  let done = 0;
  for (const { el, filename } of items) {
    const dataUrl = await cardToPng(el);
    zip.file(filename, dataUrl.split(",")[1], { base64: true });
    onProgress?.(++done);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, `liigassa-cards-${new Date().toISOString().slice(0, 10)}.zip`);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
