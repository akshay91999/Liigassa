"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaInstagram, FaFacebook, FaWhatsapp } from "react-icons/fa";
import { LiigassaLogo, CrestWatermark, BrushNet } from "./ui/Brand";
import { NAV_LINKS } from "./Navbar";

export default function Footer() {
  const pathname = usePathname() ?? "/";
  if (pathname.startsWith("/admin") || pathname.startsWith("/owner") || pathname.startsWith("/auction/tv")) return null;

  return (
    <footer className="grain relative overflow-hidden border-t-4 border-crimson bg-ink-2 text-cream">
      <CrestWatermark className="absolute -right-16 -bottom-24 w-[420px] rotate-[-12deg]" opacity={0.07} />
      <BrushNet className="absolute -bottom-6 left-0 w-56 opacity-40" color="#3a3a3a" />

      <div className="relative mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <LiigassaLogo className="h-14 w-auto" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-cream/70">
            Anthoor&apos;s own football league, organised by <span className="text-cream">Red Star Thaliyil</span> since
            1978. Season 2 champions: <span className="text-gold">United FC Anthoor</span>.
          </p>
          <div className="mt-5 flex gap-3">
            {[
              { Icon: FaInstagram, href: "https://www.instagram.com/", label: "Instagram" },
              { Icon: FaFacebook, href: "https://www.facebook.com/", label: "Facebook" },
              { Icon: FaWhatsapp, href: "https://wa.me/", label: "WhatsApp" },
            ].map(({ Icon, href, label }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="grid h-10 w-10 place-items-center border border-white/15 transition hover:border-gold hover:text-gold"
              >
                <Icon size={18} />
              </a>
            ))}
          </div>
        </div>

        <div>
          <p className="font-cond text-xs tracking-[0.3em] text-gold uppercase">★ League</p>
          <ul className="mt-4 space-y-2">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="font-cond text-sm tracking-wider text-cream/70 uppercase hover:text-cream">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="font-cond text-xs tracking-[0.3em] text-gold uppercase">★ Get involved</p>
          <ul className="mt-4 space-y-2">
            <li><Link href="/register" className="font-cond text-sm tracking-wider text-cream/70 uppercase hover:text-cream">Register as a player</Link></li>
            <li><Link href="/auction" className="font-cond text-sm tracking-wider text-cream/70 uppercase hover:text-cream">Watch the auction</Link></li>
            <li><Link href="/login" className="font-cond text-sm tracking-wider text-cream/70 uppercase hover:text-cream">Team owner login</Link></li>
            <li><Link href="/about" className="font-cond text-sm tracking-wider text-cream/70 uppercase hover:text-cream">About Liigassa</Link></li>
            <li><Link href="/standings" className="font-cond text-sm tracking-wider text-cream/70 uppercase hover:text-cream">League table</Link></li>
          </ul>
        </div>
      </div>

      <div className="relative border-t border-white/10 py-4 text-center font-cond text-xs tracking-[0.2em] text-cream/50 uppercase">
        © {new Date().getFullYear()} Red Star Liigassa · Red Star Thaliyil
      </div>
    </footer>
  );
}
