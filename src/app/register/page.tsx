"use client";

import { readJson, statusMessage } from "@/lib/api-client";

import { useEffect, useMemo, useState, type ChangeEvent, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Check, ChevronLeft, ChevronRight, Loader2, TriangleAlert } from "lucide-react";
import AuctionCard from "@/Components/cards/AuctionCard";
import TornTitle from "@/Components/ui/TornTitle";
import { Button } from "@/Components/ui/primitives";
import { CrestWatermark } from "@/Components/ui/Brand";
import { useToast } from "@/Components/ui/Toast";
import { DatePicker, Input } from "@/Components/ui/form";
import { POSITION_THEMES } from "@/lib/positions";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, playerRegistrationSchema } from "@/lib/validation/player";
import { WARNING_TEXT, makeCutout, preloadCutoutModels, type CutoutWarning } from "@/lib/photo/cutout";
import { compressImage, extFor } from "@/lib/photo/compress";

const STEPS = ["Details", "Position", "Photo", "Account", "Review"] as const;
type Form = { fullname: string; dob: string; email: string; phone: string; place: string; position: string; foot: string; prevTeam: string; password: string; confirm: string };
const EMPTY: Form = { fullname: "", dob: "", email: "", phone: "", place: "", position: "", foot: "Right", prevTeam: "", password: "", confirm: "" };

const STEP_FIELDS: Record<number, (keyof Form)[]> = {
  0: ["fullname", "dob", "email", "phone", "place"],
  1: ["position"],
  3: ["password"],
};

function TextField({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="font-cond text-[11px] tracking-[0.25em] text-muted uppercase">{label}</span>
      <div className="mt-1">{children}</div>
      {error && <span className="mt-1 block text-xs text-[#ff8a9a]" role="alert">{error}</span>}
    </label>
  );
}

export default function RegisterPage() {
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Form | "photo", string>>>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const [cutout, setCutout] = useState<{ blob: Blob; url: string; warnings: CutoutWarning[] } | null>(null);
  const [processing, setProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ regNo: string } | null>(null);

  useEffect(() => { if (step === 2) preloadCutoutModels(); }, [step]);
  useEffect(() => () => { if (cutout) URL.revokeObjectURL(cutout.url); }, [cutout]);

  const set = (k: keyof Form) => (e: ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const previewPlayer = useMemo(() => ({
    fullname: form.fullname || "Your name",
    position: form.position || "Midfielder",
    dob: form.dob,
    place: form.place || "Your place",
    foot: form.foot,
    regNo: done?.regNo ?? "LG-????",
    image: cutout?.url ?? null,
  }), [form, cutout, done]);

  function validateStep(s: number): boolean {
    const fields = STEP_FIELDS[s];
    const next: typeof errors = {};
    if (fields) {
      const r = playerRegistrationSchema.safeParse({ ...form, password: form.password || undefined, prevTeam: form.prevTeam || undefined });
      const fe = r.success ? {} : r.error.flatten().fieldErrors;
      for (const f of fields) if (fe[f as keyof typeof fe]?.[0]) next[f] = fe[f as keyof typeof fe]![0];
    }
    if (s === 1 && !form.position) next.position = "Choose a position";
    if (s === 2 && !photo) next.photo = "Add a photo of yourself";
    if (s === 3) {
      if (!form.password) next.password = "Create a password to track your registration";
      else if (form.password !== form.confirm) next.confirm = "Passwords don't match";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) { setErrors({ photo: "Use a JPG, PNG or WebP photo" }); return; }
    if (file.size > MAX_IMAGE_BYTES) { setErrors({ photo: "Photo must be 5 MB or smaller" }); return; }
    setErrors({});
    setPhoto(file);
    setCutout(null);
    setProcessing(true);
    try {
      const r = await makeCutout(file);
      setCutout({ blob: r.blob, url: r.previewUrl, warnings: r.warnings });
    } catch (err) {
      console.warn("cut-out failed, server will process it", err);
      setCutout(null);
      toast("We'll cut out your photo after you submit. Your preview shows the placeholder.", "info");
    } finally {
      setProcessing(false);
    }
  }

  async function submit() {
    if (![0, 1, 2, 3].every(validateStep)) { toast("Some details need fixing", "error"); return; }
    setSubmitting(true);
    try {
      const fd = new FormData();
      (Object.keys(form) as (keyof Form)[]).forEach((k) => { if (k !== "confirm" && form[k]) fd.append(k, form[k]); });
      fd.append("image", await compressImage(photo!, { name: "original.jpg" }));
      if (cutout) fd.append("cutout", new File([cutout.blob], `cutout.${extFor(cutout.blob)}`, { type: cutout.blob.type }));
      const res = await fetch("/api/register", { method: "POST", body: fd });
      const data = await readJson(res);
      if (!res.ok) {
        if (data.fieldErrors) {
          const fe = data.fieldErrors as Record<string, string[]>;
          setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0]])));
          const first = (Object.keys(STEP_FIELDS) as unknown as number[]).find((s) => STEP_FIELDS[s].some((f) => fe[f]));
          if (first !== undefined) setStep(Number(first));
        }
        throw new Error(data.error ?? statusMessage(res.status));
      }
      setDone({ regNo: data.regNo });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Couldn't register. Try again.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  const next = () => { if (validateStep(step)) setStep((s) => Math.min(s + 1, STEPS.length - 1)); };
  const back = () => setStep((s) => Math.max(0, s - 1));

  if (done) {
    return (
      <section className="relative min-h-screen overflow-hidden px-4 pt-28 pb-16">
        <div className="mx-auto max-w-4xl text-center">
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-full bg-[#2fd18a] text-ink"><Check size={34} /></motion.div>
          <TornTitle align="center" title="You're registered" accent={`Reg no. ${done.regNo}`} />
          <p className="mx-auto mt-6 max-w-xl text-cream/70">The organisers will review your registration. Once approved, your card goes into the auction pool and you&apos;ll get an email. Sign in any time to check your status.</p>
          <div className="mx-auto mt-8 max-w-3xl"><AuctionCard player={previewPlayer} state="pending" /></div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/me">Track my registration</Button>
            <Button href="/" variant="ghost">Back to home</Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="relative min-h-screen overflow-hidden px-4 pt-28 pb-16">
      <CrestWatermark className="absolute -right-32 top-40 w-[600px] rotate-12" opacity={0.05} />
      <div className="relative mx-auto max-w-6xl">
        <TornTitle eyebrow="Season 3 registrations" title="Join the auction" accent="Build your card" />

        {/* stepper */}
        <ol className="mt-8 flex flex-wrap gap-2">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => i < step && setStep(i)}
                className={`flex items-center gap-2 px-3 py-1.5 font-cond text-xs tracking-[0.2em] uppercase transition ${
                  i === step ? "bg-crimson text-white" : i < step ? "bg-white/10 text-gold" : "bg-ink-2 text-cream/40"
                }`}
                aria-current={i === step ? "step" : undefined}
              >
                <span className="font-display">{i < step ? "✓" : i + 1}</span>{s}
              </button>
            </li>
          ))}
        </ol>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          {/* form side */}
          <div className="relative border border-white/10 bg-ink-2 p-6">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-crimson via-gold to-crimson" />
            <AnimatePresence mode="wait">
              <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.25 }} className="space-y-4">
                {step === 0 && (
                  <>
                    <TextField label="Full name" error={errors.fullname}><Input uiSize="lg" aria-invalid={!!errors.fullname || undefined} value={form.fullname} onChange={set("fullname")} autoComplete="name" placeholder="Akshay K" /></TextField>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextField label="Date of birth" error={errors.dob}><DatePicker uiSize="lg" value={form.dob} onChange={(v) => { setForm((f) => ({ ...f, dob: v })); setErrors((er) => ({ ...er, dob: undefined })); }} placeholder="Pick your birthday" startYear={new Date().getFullYear() - 60} endYear={new Date().getFullYear() - 10} defaultMonth={new Date(2000, 0)} aria-invalid={!!errors.dob || undefined} /></TextField>
                      <TextField label="Place" error={errors.place}><Input uiSize="lg" aria-invalid={!!errors.place || undefined} value={form.place} onChange={set("place")} placeholder="Anthoor" /></TextField>
                    </div>
                    <TextField label="Mobile number" error={errors.phone}><Input uiSize="lg" aria-invalid={!!errors.phone || undefined} type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" placeholder="98765 43210" /></TextField>
                    <TextField label="Email" error={errors.email}><Input uiSize="lg" aria-invalid={!!errors.email || undefined} type="email" value={form.email} onChange={set("email")} autoComplete="email" placeholder="you@example.com" /></TextField>
                  </>
                )}

                {step === 1 && (
                  <>
                    <p className="font-cond text-[11px] tracking-[0.25em] text-muted uppercase">Your position (sets your card colour)</p>
                    <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Position">
                      {Object.values(POSITION_THEMES).map((t) => {
                        const sel = form.position === t.label;
                        return (
                          <button
                            key={t.code}
                            type="button"
                            role="radio"
                            aria-checked={sel}
                            onClick={() => { setForm({ ...form, position: t.label }); setErrors({}); }}
                            className="relative overflow-hidden border p-4 text-left transition"
                            style={{ borderColor: sel ? t.accent : "rgba(255,255,255,.15)", background: sel ? `${t.accent}22` : "transparent" }}
                          >
                            <span className="absolute inset-y-0 left-0 w-1" style={{ background: t.accent }} />
                            <p className="font-display text-3xl" style={{ color: t.accent }}>{t.code}</p>
                            <p className="font-cond text-sm tracking-wider uppercase">{t.label}</p>
                          </button>
                        );
                      })}
                    </div>
                    {errors.position && <p className="text-xs text-[#ff8a9a]">{errors.position}</p>}
                    <p className="pt-2 font-cond text-[11px] tracking-[0.25em] text-muted uppercase">Preferred foot</p>
                    <div className="flex gap-2">
                      {["Right", "Left", "Both"].map((f) => (
                        <button key={f} type="button" onClick={() => setForm({ ...form, foot: f })} className={`flex-1 border py-2 font-cond tracking-wider uppercase ${form.foot === f ? "border-gold bg-gold text-ink" : "border-white/15"}`}>{f}</button>
                      ))}
                    </div>
                    <TextField label="Previous team (optional)"><Input uiSize="lg" aria-invalid={!!errors.prevTeam || undefined} value={form.prevTeam} onChange={set("prevTeam")} placeholder="Oruma FC" /></TextField>
                  </>
                )}

                {step === 2 && (
                  <>
                    <label className="group flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-white/20 p-8 text-center transition hover:border-gold">
                      {processing ? <Loader2 className="animate-spin text-gold" size={32} /> : <Camera className="text-gold" size={32} />}
                      <span className="font-display tracking-widest uppercase">{processing ? "Cutting you out…" : photo ? "Change photo" : "Upload your photo"}</span>
                      <span className="text-xs text-cream/50">JPG, PNG or WebP · up to 5 MB</span>
                      <input type="file" accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={onPhoto} disabled={processing} />
                    </label>
                    {errors.photo && <p className="text-xs text-[#ff8a9a]">{errors.photo}</p>}
                    {cutout?.warnings.map((w) => (
                      <p key={w} className="flex gap-2 border-l-2 border-gold bg-gold/10 p-2 text-xs text-cream"><TriangleAlert size={14} className="mt-0.5 shrink-0 text-gold" />{WARNING_TEXT[w]}</p>
                    ))}
                    <ul className="space-y-1 text-xs text-cream/60">
                      <li>✓ Waist-up, facing the camera, good light</li>
                      <li>✓ Just you in the photo; a plain background works best</li>
                      <li>✓ We remove the background and line you up on the card automatically</li>
                    </ul>
                  </>
                )}

                {step === 3 && (
                  <>
                    <p className="text-sm text-cream/70">Create a password so you can sign in later, check your approval status and download your card.</p>
                    <TextField label="Password" error={errors.password}><Input uiSize="lg" aria-invalid={!!errors.password || undefined} type="password" autoComplete="new-password" value={form.password} onChange={set("password")} /></TextField>
                    <TextField label="Confirm password" error={errors.confirm}><Input uiSize="lg" aria-invalid={!!errors.confirm || undefined} type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} /></TextField>
                  </>
                )}

                {step === 4 && (
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    {[["Name", form.fullname], ["Date of birth", form.dob], ["Phone", form.phone], ["Email", form.email], ["Place", form.place], ["Position", form.position], ["Foot", form.foot], ["Previous team", form.prevTeam || "—"]].map(([k, v]) => (
                      <div key={k} className="border-b border-white/10 pb-2"><dt className="font-cond text-[11px] tracking-[0.2em] text-muted uppercase">{k}</dt><dd>{v}</dd></div>
                    ))}
                    <p className="col-span-2 pt-2 text-xs text-cream/50">By registering you agree that your name, photo, age, place and position are shown publicly on Liigassa once approved, and that the organisers may create an AI-styled version of your photo (same face, league jersey) for your card. Your phone and email stay private.</p>
                  </dl>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 flex justify-between gap-3">
              <Button variant="ghost" onClick={back} disabled={step === 0} type="button"><ChevronLeft size={16} />Back</Button>
              {step < STEPS.length - 1 ? (
                <Button onClick={next} type="button" disabled={processing}>Next<ChevronRight size={16} /></Button>
              ) : (
                <Button onClick={submit} type="button" variant="gold" disabled={submitting}>{submitting ? "Submitting…" : "Submit registration"}</Button>
              )}
            </div>
          </div>

          {/* live card preview */}
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="mb-3 font-cond text-[11px] tracking-[0.3em] text-gold uppercase">★ Live preview of your auction card</p>
            <AuctionCard player={previewPlayer} state="pending" animate={false} />
            <p className="mt-3 text-xs text-cream/50">Already registered? <Link href="/login" className="text-gold underline">Sign in</Link> to see your status.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
