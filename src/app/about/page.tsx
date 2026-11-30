"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import TornTitle from "@/Components/ui/TornTitle";
import { Button } from "@/Components/ui/primitives";
import { BrushNet, CrestWatermark, Scribble } from "@/Components/ui/Brand";

const TIMELINE = [
  { year: "1978", title: "Red Star Thaliyil", text: "The club that organises Liigassa is founded in Thaliyil." },
  { year: "2025", title: "Liigassa kicks off", text: "Season 1: Anthoor's local league is born, with teams, a trophy and nights under the floodlights. United FC Anthoor lift the first title." },
  { year: "Season 2", title: "Bigger and louder", text: "More teams, more matches, bigger crowds under the lights. Turbo Strikers are crowned champions." },
  { year: "Season 3", title: "The live auction", text: "Players register online, get their own auction card and go under the hammer live." },
];

export default function AboutPage() {
  return (
    <div>
      <section className="crumple relative overflow-hidden px-4 pt-32 pb-20 md:px-6" style={{ background: "radial-gradient(120% 90% at 25% 20%, #d8283f, #4a0510)" }}>
        <BrushNet className="absolute bottom-0 left-0 w-64" />
        <Scribble className="absolute top-24 right-10 w-64" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 md:grid-cols-2">
          <div>
            <p className="font-cond text-sm tracking-[0.35em] text-gold uppercase">★ ★ ★ Organised by Red Star Thaliyil</p>
            <h1 className="grid-paper torn mt-4 w-fit px-6 py-2 font-dirt text-5xl text-ink uppercase md:text-7xl">Our league</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-cream/90">
              Liigassa is more than a football tournament. It&apos;s a celebration of <span className="text-gold">passion, teamwork and community</span>: local players, local clubs and the whole of Anthoor turning up under the lights.
            </p>
            <div className="mt-8 flex gap-3"><Button href="/register" variant="gold">Register</Button><Button href="/teams" variant="ghost">Meet the clubs</Button></div>
          </div>
          <motion.div initial={{ scale: 0.7, rotate: -10, opacity: 0 }} whileInView={{ scale: 1, rotate: 0, opacity: 1 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 120, damping: 12 }} className="relative mx-auto">
            <div className="absolute inset-0 rounded-full bg-gold/30 blur-3xl" />
            <Image src="/Ligassalogopng.png" alt="Red Star Thaliyil crest" width={420} height={420} className="relative animate-float drop-shadow-2xl" />
          </motion.div>
        </div>
      </section>

      <section className="relative overflow-hidden px-4 py-20 md:px-6">
        <CrestWatermark className="absolute -right-24 top-10 w-[520px] rotate-12" opacity={0.04} />
        <div className="relative mx-auto max-w-4xl">
          <TornTitle eyebrow="The story" title="Since 2025" />
          <ol className="relative mt-12 border-l-2 border-crimson/50 pl-8">
            {TIMELINE.map((t, i) => (
              <motion.li key={t.year} initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="relative mb-12 last:mb-0">
                <span className="absolute top-1 -left-[43px] grid h-6 w-6 place-items-center rounded-full bg-crimson text-[10px] text-gold">★</span>
                <p className="font-display text-3xl text-gold">{t.year}</p>
                <p className="mt-1 font-cond text-lg tracking-wider uppercase">{t.title}</p>
                <p className="mt-2 text-cream/70">{t.text}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
