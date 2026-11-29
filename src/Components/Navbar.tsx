"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { LiigassaLogo } from "./ui/Brand";

export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/fixtures", label: "Fixtures" },
  { href: "/teams", label: "Teams" },
  { href: "/players", label: "Players" },
  { href: "/auction", label: "Auction", live: true },
  { href: "/stats", label: "Stats" },
  { href: "/news", label: "News" },
  { href: "/gallery", label: "Gallery" },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export default function Navbar() {
  const pathname = usePathname() ?? "/";
  // The menu is open only for the path it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const open = openOn === pathname;
  const setOpen = (fn: (o: boolean) => boolean) => setOpenOn(fn(open) ? pathname : null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Admin, owner and TV screens use their own chrome.
  if (pathname.startsWith("/admin") || pathname.startsWith("/owner") || pathname.startsWith("/auction/tv")) return null;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled ? "border-b border-white/10 bg-ink/90 backdrop-blur-md" : "bg-gradient-to-b from-ink/80 to-transparent"
      }`}
    >
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-6">
        <Link href="/" aria-label="Liigassa home" className="shrink-0">
          <LiigassaLogo className="h-10 w-auto md:h-12" />
        </Link>

        <ul className="hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((l) => {
            const active = isActive(pathname, l.href);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`group relative font-cond text-sm tracking-[0.18em] uppercase transition-colors ${
                    active ? "text-gold" : "text-cream/80 hover:text-cream"
                  }`}
                >
                  {l.label}
                  {l.live && <span className="ml-1.5 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-full bg-crimson" />}
                  <span
                    className={`absolute -bottom-1.5 left-0 h-[2px] bg-crimson transition-all duration-300 ${
                      active ? "w-full" : "w-0 group-hover:w-full"
                    }`}
                  />
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden font-cond text-xs tracking-[0.2em] text-cream/70 uppercase hover:text-cream md:inline"
          >
            Login
          </Link>
          <Link
            href="/register"
            className="hidden bg-crimson px-4 py-2 font-display text-xs tracking-[0.2em] text-white uppercase shadow-[0_4px_0_#6e0717] transition hover:bg-[#e0213f] sm:inline-block"
          >
            Register
          </Link>
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="p-1 text-cream lg:hidden"
          >
            {open ? <X size={28} /> : <Menu size={28} />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ clipPath: "circle(0% at 95% 0%)" }}
            animate={{ clipPath: "circle(150% at 95% 0%)" }}
            exit={{ clipPath: "circle(0% at 95% 0%)" }}
            transition={{ duration: 0.5, ease: [0.7, 0, 0.3, 1] }}
            className="crumple fixed inset-0 top-[64px] z-40 flex flex-col bg-crimson-deep px-6 pt-8 lg:hidden"
          >
            {NAV_LINKS.map((l, i) => (
              <motion.div
                key={l.href}
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.05 }}
              >
                <Link
                  href={l.href}
                  className={`block border-b border-white/10 py-3 font-dirt text-4xl uppercase ${
                    isActive(pathname, l.href) ? "text-gold" : "text-cream"
                  }`}
                >
                  {l.label}
                </Link>
              </motion.div>
            ))}
            <div className="mt-8 flex gap-3">
              <Link href="/register" className="flex-1 bg-gold py-3 text-center font-display tracking-[0.2em] text-ink uppercase">
                Register
              </Link>
              <Link href="/login" className="flex-1 border border-cream py-3 text-center font-display tracking-[0.2em] uppercase">
                Login
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
