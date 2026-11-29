"use client";

import Image from "next/image";
import { motion } from "framer-motion";

export default function LoadingPage({ message = "Loading" }: { message?: string }) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink" role="status" aria-live="polite">
      <div className="flex flex-col items-center">
        <motion.div
          initial={{ scale: 0.6, opacity: 0, rotate: -12 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 160, damping: 12 }}
          className="relative"
        >
          <div className="absolute inset-0 rounded-full bg-crimson/30 blur-3xl" />
          <Image src="/Ligassalogopng.png" alt="" width={140} height={140} priority className="relative" />
        </motion.div>
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.2, duration: 0.6, ease: "easeOut" }}
          className="torn-alt mt-4 origin-left bg-crimson px-6 py-1 font-dirt text-xl tracking-wider text-cream uppercase"
        >
          {message}
        </motion.div>
        <div className="mt-4 flex gap-2">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="text-lg text-gold"
              animate={{ opacity: [0.2, 1, 0.2], y: [0, -4, 0] }}
              transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }}
            >
              ★
            </motion.span>
          ))}
        </div>
      </div>
    </div>
  );
}
