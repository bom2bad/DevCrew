"use client";

import { AnimatePresence, motion } from "motion/react";
import { Bell, FolderKanban, Moon, Search, Sun, User, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { latestSubmission, unreadInProject, useStore } from "@/lib/store";
import { cn, daysUntil, dueLabel } from "@/lib/utils";
import { Logo } from "./brand";
import { Avatar } from "./ui";

/* ---------- Theme toggle (dark ⇄ light), saved in localStorage ---------- */
// The <html data-theme> attribute is the single source of truth; components subscribe to it.
function subscribeTheme(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
const readTheme = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "dark" as const);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("devcrew:theme", next);
  };
  return (
    <button onClick={toggle} aria-label={theme === "dark" ? "เปลี่ยนเป็นธีมสว่าง" : "เปลี่ยนเป็นธีมมืด"}
      className="relative grid size-11 cursor-pointer place-items-center overflow-hidden rounded-xl border border-line bg-panel text-muted transition hover:text-text">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={theme} initial={{ y: 14, opacity: 0, rotate: -40 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ y: -14, opacity: 0, rotate: 40 }} transition={{ duration: 0.25 }}>
          {theme === "dark" ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/* ---------- Global search (Ctrl/⌘ K) over tasks, projects and people ---------- */
function GlobalSearch() {
  const { db, myTeamIds } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); inputRef.current?.focus(); setOpen(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    const projects = db.projects.filter((p) => myTeamIds.includes(p.team_id));
    const pIds = projects.map((p) => p.id);
    const memberIds = new Set(db.team_members.filter((m) => myTeamIds.includes(m.team_id)).map((m) => m.user_id));
    return [
      ...db.tasks.filter((t) => pIds.includes(t.project_id) && t.title.toLowerCase().includes(term))
        .map((t) => ({ id: t.id, kind: "งาน", label: t.title, href: `/board?task=${t.id}` })),
      ...projects.filter((p) => p.name.toLowerCase().includes(term))
        .map((p) => ({ id: p.id, kind: "โปรเจกต์", label: p.name, href: `/projects/${p.id}` })),
      ...db.profiles.filter((p) => memberIds.has(p.id) && p.username.toLowerCase().includes(term))
        .map((p) => ({ id: p.id, kind: "สมาชิก", label: p.username, href: `/chat?u=${p.id}` })),
    ].slice(0, 8);
  }, [q, db, myTeamIds]);

  const go = (href: string) => { setOpen(false); setQ(""); (document.activeElement as HTMLElement | null)?.blur(); router.push(href); };

  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <label htmlFor="global-search" className="sr-only">ค้นหางาน โปรเจกต์ หรือสมาชิก</label>
      <input
        ref={inputRef} id="global-search" value={q} autoComplete="off"
        role="combobox" aria-expanded={open && results.length > 0} aria-controls="search-results"
        onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter" && results[active]) go(results[active].href);
          if (e.key === "Escape") inputRef.current?.blur();
        }}
        placeholder="ค้นหางาน โปรเจกต์ หรือสมาชิก"
        className="min-h-11 w-full rounded-xl border border-line bg-panel pl-10 pr-16 text-sm text-text placeholder:text-muted/85 transition focus:border-brand/70 focus:outline-none"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-panel-2 px-1.5 py-0.5 text-[11px] text-muted sm:block">Ctrl K</kbd>
      <AnimatePresence>
        {open && q.trim() && (
          <motion.ul id="search-results" role="listbox" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}
            className="absolute inset-x-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-xl border border-line bg-panel p-1.5 shadow-2xl shadow-black/40">
            {results.length ? results.map((r, i) => (
              <li key={r.kind + r.id} role="option" aria-selected={i === active}>
                <button onMouseDown={(e) => e.preventDefault()} onClick={() => go(r.href)} onMouseEnter={() => setActive(i)}
                  className={cn("flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-sm", i === active && "bg-panel-2")}>
                  {r.kind === "สมาชิก" ? <User className="size-4 text-muted" /> : <FolderKanban className="size-4 text-muted" />}
                  <span className="flex-1 truncate">{r.label}</span>
                  <span className="text-xs text-muted">{r.kind}</span>
                </button>
              </li>
            )) : <li className="px-3 py-3 text-sm text-muted">ไม่พบ &quot;{q}&quot; ลองค้นด้วยคำอื่น</li>}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Notifications: my unfinished tasks that are due today or overdue ---------- */
function Notifications() {
  const { db, me, myTeamIds, reviewQueue } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pIds = db.projects.filter((p) => myTeamIds.includes(p.team_id)).map((p) => p.id);
  const items = db.tasks
    .filter((t) => pIds.includes(t.project_id) && t.assignee_id === me?.id && t.status !== "done" && daysUntil(t.due_date) <= 1)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  // Unread private messages, one row per sender.
  const unread = db.messages.filter((m) => m.recipient_id === me?.id && !m.read_at);
  const senders = [...new Set(unread.map((m) => m.sender_id))].map((id) => ({
    user: db.profiles.find((p) => p.id === id)!,
    count: unread.filter((m) => m.sender_id === id).length,
    last: unread.filter((m) => m.sender_id === id).at(-1)!,
  }));
  const groups = db.projects.filter((p) => pIds.includes(p.id)).map((project) => ({ project, unread: unreadInProject(db, project.id, me?.id ?? null) })).filter((g) => g.unread.length);
  // Work sent back to me that I still need to fix.
  const revisions = db.tasks.filter((t) => t.assignee_id === me?.id && t.status !== "review" && t.status !== "done" && latestSubmission(db, t.id)?.status === "revision_requested");
  const total = items.length + unread.length + groups.reduce((n, g) => n + g.unread.length, 0) + reviewQueue.length + revisions.length;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`การแจ้งเตือน ${total} รายการ`}
        className="relative grid size-11 cursor-pointer place-items-center rounded-xl border border-line bg-panel text-muted transition hover:text-text">
        <Bell className="size-[18px]" />
        {total > 0 && (
          <motion.span key={total} initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-white">
            {total > 9 ? "9+" : total}
          </motion.span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.15 }}
            className="fixed inset-x-4 top-[72px] z-40 max-h-[70vh] origin-top-right sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-80 overflow-y-auto rounded-2xl border border-line bg-panel p-2 shadow-2xl shadow-black/40">
            {(reviewQueue.length > 0 || revisions.length > 0) && (
              <>
                <p className="px-3 pb-1 pt-2 text-sm font-semibold">การรีวิวงาน</p>
                {reviewQueue.map((sub) => {
                  const t = db.tasks.find((x) => x.id === sub.task_id);
                  const who = db.profiles.find((p) => p.id === sub.submitter_id);
                  return (
                    <Link key={sub.id} href={`/reviews?task=${sub.task_id}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-panel-2">
                      <Avatar user={who} size={30} />
                      <span className="min-w-0 text-sm">
                        <span className="block truncate font-medium">{t?.title}</span>
                        <span className="text-xs text-warn-fg">{who?.username} ส่งงานมาให้คุณรีวิว</span>
                      </span>
                    </Link>
                  );
                })}
                {revisions.map((t) => (
                  <Link key={t.id} href={`/board?task=${t.id}`} onClick={() => setOpen(false)} className="flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-panel-2">
                    <span className="mt-2 size-2 shrink-0 rounded-full bg-danger" />
                    <span className="min-w-0 text-sm">
                      <span className="block truncate font-medium">{t.title}</span>
                      <span className="text-xs text-danger-fg">ถูกขอให้แก้ไข</span>
                    </span>
                  </Link>
                ))}
                <div className="mx-3 my-1 h-px bg-line" />
              </>
            )}
            {(senders.length > 0 || groups.length > 0) && (
              <>
                <p className="px-3 pb-1 pt-2 text-sm font-semibold">ข้อความใหม่</p>
                {groups.map((g) => (
                  <Link key={g.project.id} href={`/chat?p=${g.project.id}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-panel-2">
                    <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-brand/15 text-brand-fg"><Users className="size-4" aria-hidden /></span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block truncate font-medium">{g.project.name} <span className="text-xs font-normal text-muted">· {g.unread.length} ข้อความ</span></span>
                      <span className="block truncate text-xs text-muted">{g.unread.at(-1)!.body}</span>
                    </span>
                  </Link>
                ))}
                {senders.map((s) => (
                  <Link key={s.user.id} href={`/chat?u=${s.user.id}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-panel-2">
                    <Avatar user={s.user} size={30} />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-medium">{s.user.username} <span className="text-xs font-normal text-muted">· {s.count} ข้อความ</span></span>
                      <span className="block truncate text-xs text-muted">{s.last.body}</span>
                    </span>
                  </Link>
                ))}
                <div className="mx-3 my-1 h-px bg-line" />
              </>
            )}
            <p className="px-3 pb-1 pt-2 text-sm font-semibold">งานของคุณที่ใกล้กำหนดส่ง</p>
            {items.length ? items.map((t) => (
              <Link key={t.id} href={`/board?task=${t.id}`} onClick={() => setOpen(false)} className="flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-panel-2">
                <span className={cn("mt-2 size-2 shrink-0 rounded-full", daysUntil(t.due_date) < 0 ? "bg-danger" : "bg-warn")} />
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-medium">{t.title}</span>
                  <span className="text-xs text-muted">{dueLabel(t.due_date)}</span>
                </span>
              </Link>
            )) : <p className="px-3 py-3 text-sm text-muted">ไม่มีงานใกล้กำหนดส่ง</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Topbar() {
  const { me } = useStore();
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 bg-base/80 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8 lg:py-4">
      <Logo className="mr-1 lg:hidden [&>span]:hidden sm:[&>span]:inline" />
      <GlobalSearch />
      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        <Notifications />
        <Link href="/settings" className="lg:hidden" aria-label="ตั้งค่าบัญชี"><Avatar user={me} size={36} /></Link>
      </div>
    </header>
  );
}
