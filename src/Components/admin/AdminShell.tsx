"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard, Users, Shield, Trophy, Gavel, CalendarDays, Newspaper, Handshake,
  Images, ScrollText, UserCog, LogOut, Menu, X, ExternalLink,
} from "lucide-react";
import { LiigassaLogo } from "@/Components/ui/Brand";
import { AdminSkeleton } from "@/Components/ui/Loaders";

const NAV = [
  { href: "/admin", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/admin/players", label: "Players", Icon: Users },
  { href: "/admin/teams", label: "Teams", Icon: Shield },
  { href: "/admin/seasons", label: "Seasons", Icon: Trophy },
  { href: "/admin/auction", label: "Auction", Icon: Gavel },
  { href: "/admin/fixtures", label: "Fixtures and results", Icon: CalendarDays },
  { href: "/admin/news", label: "News", Icon: Newspaper },
  { href: "/admin/sponsors", label: "Sponsors", Icon: Handshake },
  { href: "/admin/gallery", label: "Gallery", Icon: Images },
  { href: "/admin/users", label: "Accounts", Icon: UserCog },
  { href: "/admin/audit", label: "Audit log", Icon: ScrollText },
];

export default function AdminShell({ name, children }: { name: string; children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const nav = (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, Icon }) => {
        const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-3 border-l-2 px-4 py-2.5 font-cond text-sm tracking-wider uppercase transition ${
              active ? "border-crimson bg-white/5 text-gold" : "border-transparent text-cream/70 hover:bg-white/5 hover:text-cream"
            }`}
          >
            <Icon size={17} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-ink">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/10 bg-ink-2 md:flex">
        <div className="p-5">
          <LiigassaLogo className="h-10 w-auto" />
          <p className="mt-2 font-cond text-[11px] tracking-[0.3em] text-crimson uppercase">Admin console</p>
        </div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="border-t border-white/10 p-4">
          <p className="truncate text-sm text-cream/70">{name}</p>
          <div className="mt-2 flex gap-3 font-cond text-xs tracking-wider uppercase">
            <Link href="/" className="flex items-center gap-1 text-cream/60 hover:text-cream"><ExternalLink size={13} />Site</Link>
            <button onClick={logout} className="flex items-center gap-1 text-cream/60 hover:text-crimson"><LogOut size={13} />Sign out</button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-white/10 bg-ink-2 px-4 py-3 md:hidden">
          <LiigassaLogo className="h-8 w-auto" />
          <button onClick={() => setOpen((o) => !o)} aria-label={open ? "Close menu" : "Open menu"}>
            {open ? <X /> : <Menu />}
          </button>
        </header>
        {open && <div className="border-b border-white/10 bg-ink-2 md:hidden">{nav}<button onClick={logout} className="w-full px-4 py-3 text-left font-cond text-sm tracking-wider text-crimson uppercase">Sign out</button></div>}
        <div className="min-w-0 flex-1 p-4 md:p-8">{children}</div>
      </div>
    </div>
  );
}

export function AdminHeader({ title, subtitle, actions, loading, skeleton = "list" }: {
  title: string; subtitle?: string; actions?: ReactNode;
  /** While true, a skeleton shaped like the page body shows under the header. */
  loading?: boolean; skeleton?: "list" | "table" | "cards" | "form";
}) {
  return (
    <>
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl tracking-wide text-cream uppercase md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-cream/60">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
    {loading && <AdminSkeleton variant={skeleton} />}
    </>
  );
}
