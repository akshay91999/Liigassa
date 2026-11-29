"use client";

import { readJson, statusMessage } from "@/lib/api-client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { CrestWatermark, LiigassaLogo } from "@/Components/ui/Brand";
import { Button } from "@/Components/ui/primitives";

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError("Enter your email and password");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error ?? statusMessage(res.status));
      router.replace(next && next.startsWith("/") ? next : data.home);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't sign in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <label className="block">
        <span className="font-cond text-xs tracking-[0.25em] text-muted uppercase">Email</span>
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="mt-1 w-full border border-white/15 bg-ink px-4 py-3 text-cream outline-none focus:border-gold"
        />
      </label>
      <label className="block">
        <span className="font-cond text-xs tracking-[0.25em] text-muted uppercase">Password</span>
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full border border-white/15 bg-ink px-4 py-3 text-cream outline-none focus:border-gold"
        />
      </label>
      {error && <p className="text-sm text-[#ff8a9a]" role="alert">{error}</p>}
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 pt-24 pb-16">
      <CrestWatermark className="absolute -left-24 top-24 w-[520px] -rotate-12" opacity={0.06} />
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md border border-white/10 bg-ink-2 p-8"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-crimson via-gold to-crimson" />
        <LiigassaLogo className="mx-auto h-12 w-auto" />
        <h1 className="grid-paper torn mx-auto mt-6 mb-6 w-fit px-6 py-1 font-dirt text-3xl text-ink uppercase">Sign in</h1>
        <p className="mb-6 text-center text-sm text-cream/60">
          For team owners, organisers and registered players. Watching the auction doesn&apos;t need an account.
        </p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </motion.div>
    </section>
  );
}
