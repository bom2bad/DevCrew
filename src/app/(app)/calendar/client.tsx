"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/ui";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export default function CalendarPage() {
  const { db, myTeamIds } = useStore();
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [dir, setDir] = useState(0);
  const [selected, setSelected] = useState(() => key(new Date()));

  const projects = db.projects.filter((p) => myTeamIds.includes(p.team_id));
  const tasks = db.tasks.filter((t) => projects.some((p) => p.id === t.project_id));

  // Group everything with a date by calendar day.
  const byDay = new Map<string, { id: string; title: string; href: string; kind: "task" | "project"; done: boolean }[]>();
  const add = (iso: string, v: { id: string; title: string; href: string; kind: "task" | "project"; done: boolean }) => {
    const k = key(new Date(iso));
    byDay.set(k, [...(byDay.get(k) ?? []), v]);
  };
  tasks.forEach((t) => add(t.due_date, { id: t.id, title: t.title, href: `/projects/${t.project_id}?task=${t.id}`, kind: "task", done: t.status === "done" }));
  projects.forEach((p) => add(p.deadline, { id: p.id, title: `ส่งโปรเจกต์: ${p.name}`, href: `/projects/${p.id}`, kind: "project", done: false }));

  // Monday-first grid
  const offset = (cursor.getDay() + 6) % 7;
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, i) => {
    const n = i - offset + 1;
    return n >= 1 && n <= daysInMonth ? new Date(cursor.getFullYear(), cursor.getMonth(), n) : null;
  });
  const todayKey = key(new Date());
  const move = (d: number) => { setDir(d); setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + d, 1)); };
  const selectedItems = byDay.get(selected) ?? [];
  const [sy, sm, sd] = selected.split("-").map(Number);

  return (
    <>
      <PageHeader title="ปฏิทิน" sub="กำหนดส่งงานและโปรเจกต์ของทุกทีมในที่เดียว" />
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="rounded-2xl border border-line bg-panel p-4 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-semibold">{cursor.toLocaleDateString("th-TH", { month: "long", year: "numeric" })}</h2>
            <div className="flex gap-1">
              <button onClick={() => move(-1)} aria-label="เดือนก่อนหน้า" className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-panel-2"><ChevronLeft className="size-5" /></button>
              <button onClick={() => move(1)} aria-label="เดือนถัดไป" className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-panel-2"><ChevronRight className="size-5" /></button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">{WEEKDAYS.map((d) => <div key={d} className="py-2">{d}</div>)}</div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={cursor.toISOString()} initial={{ opacity: 0, x: dir * 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -24 }} transition={{ duration: 0.25 }}
              className="grid grid-cols-7 gap-1">
              {cells.map((d, i) => {
                if (!d) return <div key={i} />;
                const k = key(d);
                const items = byDay.get(k) ?? [];
                const isSel = k === selected;
                return (
                  <button key={i} onClick={() => setSelected(k)} aria-pressed={isSel} aria-label={`${d.getDate()} มี ${items.length} รายการ`}
                    className={cn("relative flex aspect-square cursor-pointer flex-col items-center justify-start gap-1 rounded-xl pt-2 text-sm transition", isSel ? "bg-lime font-semibold text-ink" : "hover:bg-panel-2", k === todayKey && !isSel && "ring-1 ring-lime")}>
                    {d.getDate()}
                    <span className="flex gap-0.5">
                      {items.slice(0, 3).map((it) => <span key={it.id} className={cn("size-1.5 rounded-full", isSel ? "bg-ink" : it.kind === "project" ? "bg-violet" : it.done ? "bg-muted" : "bg-amber")} />)}
                    </span>
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-amber" />งานที่ต้องส่ง</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-violet" />กำหนดส่งโปรเจกต์</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-muted" />เสร็จแล้ว</span>
          </div>
        </section>

        <section className="h-fit rounded-2xl border border-line bg-panel p-6" aria-live="polite">
          <h2 className="mb-4 text-xl font-semibold">{new Date(sy, sm, sd).toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long" })}</h2>
          {selectedItems.length ? (
            <ul className="flex flex-col gap-2">
              {selectedItems.map((it, i) => (
                <motion.li key={it.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                  <Link href={it.href} className={cn("block rounded-xl border-l-4 bg-panel-2 px-4 py-3 text-sm transition hover:translate-x-1", it.kind === "project" ? "border-violet" : it.done ? "border-muted text-muted line-through" : "border-amber")}>
                    {it.title}
                  </Link>
                </motion.li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">ไม่มีกำหนดส่งในวันนี้</p>}
        </section>
      </div>
    </>
  );
}
