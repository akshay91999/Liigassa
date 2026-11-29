"use client";

import { readJson, statusMessage } from "@/lib/api-client";

import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { useToast } from "@/Components/ui/Toast";
import { compressImage } from "@/lib/photo/compress";

export interface Uploaded { url: string; width?: number; height?: number }

/** Uploads images to Cloudinary via /api/admin/upload. */
export default function Uploader({ folder, multiple = false, label = "Upload image", onDone }: {
  folder: "crests" | "sponsors" | "gallery" | "news";
  multiple?: boolean;
  label?: string;
  onDone: (files: Uploaded[]) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <label className={`inline-flex cursor-pointer items-center gap-1.5 border border-white/20 px-3 py-1.5 font-cond text-xs tracking-[0.15em] uppercase hover:border-white/50 ${busy ? "pointer-events-none opacity-50" : ""}`}>
      {busy ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />} {busy ? "Uploading…" : label}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/svg+xml"
        multiple={multiple}
        className="sr-only"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!files.length) return;
          setBusy(true);
          try {
            // One file per request keeps each upload under the 4.5 MB serverless body limit.
            const done: Uploaded[] = [];
            for (const f of files) {
              const fd = new FormData();
              fd.append("folder", folder);
              fd.append("files", await compressImage(f, { maxSide: folder === "gallery" ? 2400 : 1200, name: f.name }));
              const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
              const data = await readJson(res);
              if (!res.ok) throw new Error(`${f.name}: ${data.error ?? statusMessage(res.status)}`);
              done.push(...data.files);
            }
            onDone(done);
          } catch (err) {
            toast((err as Error).message, "error");
          } finally {
            setBusy(false);
          }
        }}
      />
    </label>
  );
}
