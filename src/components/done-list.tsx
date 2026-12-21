"use client";

import { AnimatePresence, motion } from "motion/react";
import { CircleCheckBig, LayoutGrid, RotateCcw } from "lucide-react";
import { useStore } from "@/lib/store";
import type { Task } from "@/lib/types";
import { cn, formatDate, sameDay } from "@/lib/utils";
import { useToast } from "./providers";
import { Avatar, PriorityChip } from "./ui";

export type BoardView = "board" | "done";

/** Tabs that switch between the Kanban board and the list of finished work. */
export function ViewTabs({ view, onChange, doneCount }: { view: BoardView; onChange: (v: BoardView) => void; doneCount: number }) {
  const tabs = [
    { id: "board" as const, label: "กระดานงาน", icon: LayoutGrid },
    { id: "done" as const, label: "งานที่เสร็จแล้ว", icon: CircleCheckBig, count: doneCount },
  ];
  return (
    <div role="tablist" aria-label="มุมมอง" className="mb-5 flex w-fit rounded-xl border border-line bg-base p-1">
      {tabs.map((t) => {
        const active = view === t.id;
        const Icon = t.icon;
        return (
          <button key={t.id} role="tab" aria-selected={active} onClick={() => onChange(t.id)}
            className={cn("relative flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors", active ? "text-brand-fg" : "text-muted hover:text-text")}>
            {active && <motion.span layoutId="view-tab" transition={{ type: "spring", stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-lg border border-brand/30 bg-brand/12" />}
            <Icon className="relative size-4" aria-hidden />
            <span className="relative">{t.label}</span>
            {t.count !== undefined && <span className="relative rounded-full bg-panel-2 px-1.5 text-xs tabular-nums text-muted">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

// Older seed/localStorage tasks may lack completed_at; fall back to the due date.
const doneAt = (t: Task) => t.completed_at ?? t.due_date;

function groupLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, today)) return "วันนี้";
  if (sameDay(d, yesterday)) return "เมื่อวาน";
  const days = Math.floor((today.getTime() - d.getTime()) / 86_400_000);
  if (days < 7) return "สัปดาห์นี้";
  if (days < 30) return "เดือนนี้";
  return "ก่อนหน้านี้";
}

/** Finished tasks, newest first, grouped by when they were completed. */
export function DoneList({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) {
  const { db, dispatch } = useStore();
  const toast = useToast();
  const done = tasks.filter((t) => t.status === "done").sort((a, b) => doneAt(b).localeCompare(doneAt(a)));

  if (!done.length) {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed border-line py-14 text-center">
        <CircleCheckBig className="mb-3 size-8 text-muted" aria-hidden />
        <p className="font-semibold">ยังไม่มีงานที่เสร็จ</p>
        <p className="mt-1 text-sm text-muted">ย้ายการ์ดไปคอลัมน์ “เสร็จสิ้น” แล้วงานจะมาอยู่ที่นี่</p>
      </div>
    );
  }

  const groups: { label: string; items: Task[] }[] = [];
  for (const t of done) {
    const label = groupLabel(doneAt(t));
    const g = groups.at(-1);
    if (g?.label === label) g.items.push(t);
    else groups.push({ label, items: [t] });
  }

  return (
    <div className="flex flex-col gap-6">
      {groups.map((g) => (
        <section key={g.label} aria-label={g.label}>
          <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
            {g.label}<span className="rounded-full bg-panel-2 px-1.5 font-medium">{g.items.length}</span>
          </h3>
          <ul className="overflow-hidden rounded-xl border border-line">
            <AnimatePresence initial={false}>
              {g.items.map((t, i) => {
                const project = db.projects.find((p) => p.id === t.project_id);
                const user = db.profiles.find((p) => p.id === t.assignee_id);
                return (
                  <motion.li key={t.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24, height: 0 }}
                    transition={{ duration: 0.22, delay: Math.min(i, 8) * 0.02 }} className={cn("bg-panel-2/60", i > 0 && "border-t border-line")}>
                    <div className="flex items-center gap-3 px-4 py-3">
                      <CircleCheckBig className="size-5 shrink-0 text-brand-fg" aria-hidden />
                      <button onClick={() => onOpen(t.id)} className="min-w-0 flex-1 cursor-pointer text-left">
                        <span className="block truncate font-medium hover:text-brand-fg">{t.title}</span>
                        <span className="block truncate text-xs text-muted">{project?.name} · เสร็จเมื่อ {formatDate(doneAt(t))}</span>
                      </button>
                      <span className="hidden sm:block"><PriorityChip priority={t.priority} /></span>
                      <Avatar user={user} size={26} />
                      <button onClick={() => { dispatch({ type: "moveTask", taskId: t.id, status: "doing" }); toast(`เปิดงาน “${t.title}” อีกครั้ง`); }}
                        aria-label={`เปิดงาน ${t.title} อีกครั้ง`} title="เปิดงานอีกครั้ง"
                        className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-panel hover:text-text">
                        <RotateCcw className="size-4" />
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </section>
      ))}
    </div>
  );
}
