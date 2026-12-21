"use client";

import { motion } from "motion/react";
import { CalendarDays, LayoutDashboard, LogOut, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Avatar } from "./ui";

const NAV = [
  { href: "/dashboard", label: "ภาพรวม", icon: LayoutDashboard },
  { href: "/teams", label: "ทีมของฉัน", icon: Users },
  { href: "/calendar", label: "ปฏิทิน", icon: CalendarDays },
  { href: "/settings", label: "ตั้งค่า", icon: Settings },
];

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2 font-[family-name:var(--font-display)] text-lg font-bold", className)}>
      {/* Three overlapping circles = a crew */}
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <circle cx="11" cy="13" r="7" fill="#8b7bff" />
        <circle cx="21" cy="13" r="7" fill="#c6f432" style={{ mixBlendMode: "screen" }} />
        <circle cx="16" cy="21" r="7" fill="#5cc8ff" style={{ mixBlendMode: "screen" }} opacity="0.85" />
      </svg>
      CampusCrew
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { me, hydrated, dispatch } = useStore();
  const pathname = usePathname();
  const router = useRouter();

  // Protected routes: send signed-out visitors to /login.
  useEffect(() => {
    if (hydrated && !me) router.replace("/login");
  }, [hydrated, me, router]);

  if (!hydrated || !me) {
    return (
      <div className="grid min-h-screen place-items-center" aria-busy="true">
        <motion.div className="size-10 rounded-full border-2 border-line border-t-lime" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }} />
      </div>
    );
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/") || (href === "/teams" && pathname.startsWith("/projects"));

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-panel/60 px-4 py-6 lg:flex">
        <Logo className="px-3" />
        <nav className="mt-10 flex flex-col gap-1" aria-label="เมนูหลัก">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={cn("relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors", active ? "text-ink" : "text-muted hover:text-text")}>
                {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-lime" />}
                <Icon className="relative size-5" aria-hidden />
                <span className="relative">{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex items-center gap-3 rounded-2xl border border-line bg-panel p-3">
          <Avatar user={me} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{me.username}</p>
            <p className="truncate text-xs text-muted">{me.email}</p>
          </div>
          <button onClick={() => { dispatch({ type: "logout" }); router.push("/"); }} aria-label="ออกจากระบบ"
            className="grid size-9 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-panel-2 hover:text-coral">
            <LogOut className="size-4" />
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-ink/85 px-5 py-3 backdrop-blur lg:hidden">
        <Logo />
        <Avatar user={me} size={32} />
      </header>

      <main className="mx-auto w-full min-w-0 max-w-6xl px-5 pb-28 pt-8 sm:px-8 lg:pb-12 lg:pt-10">
        {/* Keyed by path so each page gets a soft enter transition */}
        <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
          {children}
        </motion.div>
      </main>

      {/* Mobile bottom nav (≤ 5 items, thumb reachable) */}
      <nav aria-label="เมนูหลัก" className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-4 rounded-2xl border border-line bg-panel/95 p-1.5 shadow-2xl shadow-black/40 backdrop-blur lg:hidden">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={cn("relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium", active ? "text-ink" : "text-muted")}>
              {active && <motion.span layoutId="mnav-pill" className="absolute inset-0 rounded-xl bg-lime" />}
              <Icon className="relative size-5" aria-hidden />
              <span className="relative">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
