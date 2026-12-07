"use client";


/** Wait for the next paint — or 80 ms when the tab is in the background (no frames are painted then). */
export function settle(): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    requestAnimationFrame(() => requestAnimationFrame(finish));
    setTimeout(finish, 80);
  });
}

/**
 * Freeze a card in its finished state while it's photographed. The card's entrance animations
 * (photo rising, name/position strips sliding in) would otherwise restart inside the snapshot
 * at their first frame — invisible — leaving only the background in the PNG.
 */
async function frozen<T>(el: HTMLElement, fn: () => Promise<T>): Promise<T> {
  el.setAttribute("data-exporting", "");
  try {
    // let the style change apply, and make sure every image inside (the player photo) is decoded
    await settle();
    await Promise.all([...el.querySelectorAll("img")].map((img) => {
      img.loading = "eager"; // a lazy (grid) photo must load now
      const ready = img.complete ? img.decode().catch(() => {}) : new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); });
      return Promise.race([ready, new Promise((r) => setTimeout(r, 6000))]);
    }));
    return await fn();
  } finally {
    el.removeAttribute("data-exporting");
  }
}

/** Renders a card element to a PNG data URL, `width` pixels wide (2000 for sharing, smaller for PDFs). */
export async function cardToPng(el: HTMLElement, width = 2000): Promise<string> {
  await document.fonts.ready;
  const { toPng } = await import("html-to-image");
  return frozen(el, () => toPng(el, { pixelRatio: width / el.getBoundingClientRect().width, cacheBust: true }));
}

/** Same as cardToPng but JPEG (much smaller), for embedding many cards in a PDF. */
export async function cardToJpeg(el: HTMLElement, width = 1100): Promise<string> {
  await document.fonts.ready;
  const { toJpeg } = await import("html-to-image");
  return frozen(el, () => toJpeg(el, { pixelRatio: width / el.getBoundingClientRect().width, quality: 0.86, backgroundColor: "#0b0b0b", cacheBust: true }));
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
