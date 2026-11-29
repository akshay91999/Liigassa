"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { useToast } from "@/Components/ui/Toast";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function urlBase64ToUint8Array(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/** Registers the service worker once per page load. */
export function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}

/** "Notify me" toggle for auction start, kick-offs and approvals. Hidden when push isn't configured. */
export default function NotifyButton({ className = "" }: { className?: string }) {
  const toast = useToast();
  const [state, setState] = useState<"unsupported" | "off" | "on" | "busy">("unsupported");

  useEffect(() => {
    if (!VAPID || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setState(s ? "on" : "off")).catch(() => setState("off"));
  }, []);

  if (state === "unsupported") return null;

  async function toggle() {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: existing.endpoint }) });
        await existing.unsubscribe();
        setState("off");
        toast("Notifications off", "info");
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState("off"); toast("Allow notifications in your browser settings to get alerts", "info"); return; }
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID!) });
      await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON() }) });
      setState("on");
      toast("You'll get alerts for the auction and kick-offs", "success");
    } catch {
      setState("off");
      toast("Couldn't turn on notifications on this device", "error");
    }
  }

  return (
    <button onClick={toggle} disabled={state === "busy"} className={`inline-flex items-center gap-1.5 border border-white/15 px-3 py-1.5 font-cond text-xs tracking-[0.2em] uppercase hover:border-gold ${className}`}>
      {state === "on" ? <BellOff size={13} /> : <Bell size={13} />}
      {state === "on" ? "Alerts on" : "Notify me"}
    </button>
  );
}
