"use client";

import { motion } from "motion/react";
import { CalendarDays, ClipboardCheck, Crown, Folder, House, LogOut, MessageCircle, SquareKanban, Zap } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Logo } from "./brand";
import { useToast } from "./providers";
import { Topbar } from "./topbar";
import { Avatar } from "./ui";

const NAV = [
  { href: "/dashboard", label: "หน้าหลัก", icon: House },
  { href: "/board", label: "กระดานงาน", icon: SquareKanban },
  { href: "/reviews", label: "ตรวจงาน", icon: ClipboardCheck, badge: "reviews" as const },
  { href: "/projects", label: "โปรเจกต์", icon: Folder, also: ["/teams"] },
  { href: "/chat", label: "แชท", icon: MessageCircle, badge: "chat" as const },
  // On phones the bottom bar holds 5 items; the home page already shows the calendar and activity.
  { href: "/calendar", label: "ปฏิทิน", icon: CalendarDays, desktopOnly: true },
  { href: "/activity", label: "กิจกรรมล่าสุด", icon: Zap, desktopOnly: true },
];

function Badge({ n, label, className }: { n: number; label: string; className?: string }) {
  if (!n) return null;
  return (
    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} aria-label={`${n} ${label}`}
      className={cn("grid min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[11px] font-bold leading-5 text-white", className)}>
      {n > 9 ? "9+" : n}
    </motion.span>
  );
}

export { Logo };

export function AppShell({ children }: { children: React.ReactNode }) {
  const { db, me, hydrated, dispatch, unreadCount, reviewQueue } = useStore();
  const toast = useToast();
  const pathname = usePathname();
  const router = useRouter();

  // Protected routes: send signed-out visitors to /login.
  useEffect(() => {
    if (hydrated && !me) router.replace("/login");
  }, [hydrated, me, router]);

  if (!hydrated || !me) {
    return (
      <div className="grid min-h-screen place-items-center" aria-busy="true">
        <motion.div className="size-10 rounded-full border-2 border-line border-t-brand" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }} />
      </div>
    );
  }

  const isActive = (n: (typeof NAV)[number]) =>
    [n.href, ...(n.also ?? [])].some((h) => pathname === h || pathname.startsWith(h + "/"));
  const myTeam = db.team_members.find((m) => m.user_id === me.id && m.role === "owner") ?? db.team_members.find((m) => m.user_id === me.id);
  const teamName = db.teams.find((t) => t.id === myTeam?.team_id)?.name;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-sidebar px-3.5 py-6 lg:flex">
        <Logo className="px-2.5" />
        <nav className="mt-8 flex flex-col gap-1" aria-label="เมนูหลัก">
          {NAV.map((n) => {
            const active = isActive(n);
            const Icon = n.icon;
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                className={cn("relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors", active ? "font-semibold text-brand-fg" : "text-muted hover:bg-panel hover:text-text")}>
                {active && (
                  <motion.span layoutId="nav-pill" transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl border border-brand/35 bg-gradient-to-r from-brand/18 to-brand/5" />
                )}
                <Icon className="relative size-[18px]" aria-hidden />
                <span className="relative">{n.label}</span>
                {n.badge && <Badge n={n.badge === "chat" ? unreadCount : reviewQueue.length} label={n.badge === "chat" ? "ข้อความที่ยังไม่อ่าน" : "งานรอตรวจ"} className="relative ml-auto" />}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-3">
          <div className="rounded-2xl border border-brand/25 bg-gradient-to-b from-brand/10 to-transparent p-4">
            <p className="flex items-center gap-2 font-semibold"><Crown className="size-4 text-warn" aria-hidden />CampusCrew Pro</p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">ทีมไม่จำกัดจำนวน พื้นที่ไฟล์มากขึ้น และรายงานความคืบหน้าอัตโนมัติ</p>
            <button onClick={() => toast("แพ็กเกจ Pro เปิดให้ใช้เร็วๆ นี้")} className="btn-glow mt-3 min-h-10 w-full cursor-pointer rounded-xl bg-brand text-sm font-semibold text-[#0c1a12] transition hover:brightness-110 active:scale-[0.98]">
              ดูแพ็กเกจ Pro
            </button>
          </div>
          <div className="flex items-center gap-1 rounded-2xl border border-line bg-panel p-2.5">
            <Link href="/settings" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-0.5 transition hover:opacity-90" aria-label="ตั้งค่าบัญชี">
              <Avatar user={me} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{me.username}</span>
                <span className="block truncate text-xs text-muted">{me.title ?? "สมาชิก"}{teamName && ` · ${teamName}`}</span>
              </span>
            </Link>
            <button onClick={() => { dispatch({ type: "logout" }); router.push("/"); }} aria-label="ออกจากระบบ"
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-panel-2 hover:text-danger-fg">
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <Topbar />
        <main className="mx-auto w-full max-w-[1240px] px-4 pb-28 pt-2 sm:px-6 lg:px-8 lg:pb-10">
          <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav aria-label="เมนูหลัก" className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-5 rounded-2xl border border-line bg-panel/95 p-1.5 shadow-2xl shadow-black/40 backdrop-blur lg:hidden">
        {NAV.filter((n) => !n.desktopOnly).map((n) => {
          const active = isActive(n);
          const Icon = n.icon;
          return (
            <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
              className={cn("relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium", active ? "text-brand-fg" : "text-muted")}>
              {active && <motion.span layoutId="mnav-pill" className="absolute inset-0 rounded-xl border border-brand/30 bg-brand/12" />}
              <Icon className="relative size-5" aria-hidden />
              {n.badge && <Badge n={n.badge === "chat" ? unreadCount : reviewQueue.length} label={n.badge === "chat" ? "ข้อความที่ยังไม่อ่าน" : "งานรอตรวจ"} className="absolute right-[18%] top-0.5" />}
              <span className="relative truncate">{n.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
