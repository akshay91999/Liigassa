"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Section heading on a torn grid-paper strip, with an optional eyebrow
 * and a second crimson strip — the poster language from the auction cards.
 */
export default function TornTitle({
  eyebrow,
  title,
  accent,
  align = "left",
  className = "",
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  accent?: ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  const alignCls = align === "center" ? "items-center text-center" : "items-start";
  return (
    <div className={`flex flex-col gap-2 ${alignCls} ${className}`}>
      {eyebrow && (
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="font-cond text-xs tracking-[0.3em] text-gold uppercase"
        >
          ★ ★ ★&nbsp;&nbsp;{eyebrow}
        </motion.p>
      )}
      <motion.h2
        initial={{ opacity: 0, x: -40, rotate: -1.5 }}
        whileInView={{ opacity: 1, x: 0, rotate: -0.5 }}
        viewport={{ once: true }}
        transition={{ type: "spring", stiffness: 180, damping: 16 }}
        className="grid-paper torn px-6 py-2 font-dirt text-4xl leading-none text-ink uppercase md:text-6xl"
      >
        {title}
      </motion.h2>
      {accent && (
        <motion.p
          initial={{ opacity: 0, x: -30 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.15, type: "spring", stiffness: 180, damping: 16 }}
          className="torn-alt bg-crimson px-5 py-1.5 font-dirt text-xl text-cream uppercase md:text-3xl"
        >
          {accent}
        </motion.p>
      )}
    </div>
  );
}
