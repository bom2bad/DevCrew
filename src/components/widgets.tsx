"use client";

import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { useStore } from "@/lib/store";
import type { Project } from "@/lib/types";
import { cn, daysUntil, formatDate, projectProgress, sameDay } from "@/lib/utils";
import { AvatarStack, PROJECT_BAR, ProjectPill, Progress } from "./ui";

/* ---------- Number that counts up once ---------- */
export function CountUp({ to }: { to: number }) {
  const v = useMotionValue(0);
  const rounded = useTransform(v, (n) => Math.round(n));
  useEffect(() => {
    const c = animate(v, to, { duration: 0.8, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [to, v]);
  return <motion.span>{rounded}</motion.span>;
}

/* ---------- Sparkline: smooth line that draws itself in ---------- */
export function Sparkline({ data, color }: { data: number[]; color: string }) {
  const id = useId();
  const w = 72, h = 26, pad = 3;
  const max = Math.max(...data), min = Math.min(...data);
  const pts = data.map((v, i) => [pad + (i * (w - pad * 2)) / (data.length - 1), h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2)]);
  // Catmull-Rom → cubic Bézier for a soft curve
  const d = pts.reduce((acc, [x, y], i, a) => {
    if (i === 0) return `M${x},${y}`;
    const [x0, y0] = a[i - 2] ?? a[i - 1], [x1, y1] = a[i - 1], [x3, y3] = a[i + 1] ?? [x, y];
    return `${acc} C${x1 + (x - x0) / 6},${y1 + (y - y0) / 6} ${x - (x3 - x1) / 6},${y - (y3 - y1) / 6} ${x},${y}`;
  }, "");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-6 w-16" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".25" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
      </defs>
      <motion.path d={`${d} L${w - pad},${h} L${pad},${h} Z`} fill={`url(#${id})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.6 }} />
      <motion.path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />
    </svg>
  );
}

/* ---------- Stat tile ---------- */
export function StatCard({ icon, tint, value, label, delta, spark, sparkColor }: {
  icon: React.ReactNode; tint: string; value: number; label: string; delta?: string; spark: number[]; sparkColor: string;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-panel p-4 sm:flex-row sm:items-center sm:gap-3.5">
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl [&>svg]:size-5", tint)} aria-hidden>{icon}</span>
      <div className="w-full min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="text-2xl font-bold tabular-nums"><CountUp to={value} /></span>
          {delta && <span className="whitespace-nowrap text-xs font-medium text-brand-fg">{delta}</span>}
          <span className="ml-auto hidden shrink-0 sm:block"><Sparkline data={spark} color={sparkColor} /></span>
        </div>
        <p className="truncate text-sm text-muted">{label}</p>
      </div>
    </div>
  );
}

/* ---------- Project card with coloured top edge ---------- */
export function ProjectCard({ project }: { project: Project }) {
  const { db } = useStore();
  const tasks = db.tasks.filter((t) => t.project_id === project.id);
  const { done, total, pct, status } = projectProgress(tasks);
  // A finished project's completion date is when its last task was done.
  const finishedAt = status === "done" ? tasks.map((t) => t.completed_at ?? t.due_date).sort().at(-1) : undefined;
  const members = db.team_members.filter((m) => m.team_id === project.team_id).map((m) => db.profiles.find((p) => p.id === m.user_id)!);
  return (
    <Link href={`/projects/${project.id}`} className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-panel-2 p-4 pt-5 transition duration-300 hover:-translate-y-1 hover:border-accent/50">
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: PROJECT_BAR[status] }} aria-hidden />
      <div className="flex items-center justify-between gap-2">
        <ProjectPill status={status} />
        <AvatarStack users={members} size={24} />
      </div>
      <h3 className="mt-3 font-semibold group-hover:text-brand-fg">{project.name}</h3>
      <p className="mt-1 line-clamp-2 flex-1 text-sm text-muted">{project.description}</p>
      {finishedAt && (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="text-muted">เสร็จเมื่อ {formatDate(finishedAt)}</span>
          {/* Compare the day the last task was finished with the project deadline. */}
          {daysUntil(finishedAt) <= daysUntil(project.deadline)
            ? <span className="rounded-full bg-brand/12 px-2 py-0.5 font-medium text-brand-fg">ส่งทันกำหนด</span>
            : <span className="rounded-full bg-warn/14 px-2 py-0.5 font-medium text-warn-fg">ช้ากว่ากำหนด</span>}
        </p>
      )}
      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-muted">{done}/{total} งานเสร็จ</span>
        <span className="font-semibold tabular-nums">{pct}%</span>
      </div>
      <div className="mt-2"><Progress value={pct} color={PROJECT_BAR[status]} /></div>
    </Link>
  );
}

/* ---------- Month calendar with due-date dots ---------- */
const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

export type CalItem = { id: string; title: string; href: string; date: string; color: string; done?: boolean; kind: "task" | "project" };

/** Every dated thing the signed-in user can see: task due dates + project deadlines. */
export function useCalendarItems(): CalItem[] {
  const { db, myTeamIds } = useStore();
  const projects = db.projects.filter((p) => myTeamIds.includes(p.team_id));
  const tasks = db.tasks.filter((t) => projects.some((p) => p.id === t.project_id));
  return [
    ...tasks.map((t) => ({
      id: t.id, title: t.title, href: `/board?task=${t.id}`, date: t.due_date, done: t.status === "done", kind: "task" as const,
      color: t.status === "done" ? "var(--muted)" : t.priority === "high" ? "var(--danger)" : t.status === "review" ? "var(--warn)" : "var(--accent)",
    })),
    ...projects.map((p) => ({ id: p.id, title: `ส่งโปรเจกต์: ${p.name}`, href: `/projects/${p.id}`, date: p.deadline, color: "var(--brand)", kind: "project" as const })),
  ];
}

export function MonthCalendar({ items, selected, onSelect, size = "sm" }: { items: CalItem[]; selected: Date; onSelect: (d: Date) => void; size?: "sm" | "lg" }) {
  const [cursor, setCursor] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1));
  const [dir, setDir] = useState(0);
  const today = new Date();

  const start = new Date(cursor);
  start.setDate(1 - cursor.getDay()); // Sunday-first grid, like the mockup
  const weeks = Math.ceil((cursor.getDay() + new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const move = (d: number) => { setDir(d); setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + d, 1)); };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <button onClick={() => move(-1)} aria-label="เดือนก่อนหน้า" className="grid size-9 cursor-pointer place-items-center rounded-lg border border-line text-muted transition hover:text-text"><ChevronLeft className="size-4" /></button>
        <p className="font-semibold">{cursor.toLocaleDateString("th-TH", { month: "long", year: "numeric" })}</p>
        <button onClick={() => move(1)} aria-label="เดือนถัดไป" className="grid size-9 cursor-pointer place-items-center rounded-lg border border-line text-muted transition hover:text-text"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-xs text-muted">{WEEKDAYS.map((d) => <div key={d} className="py-1.5">{d}</div>)}</div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={cursor.toISOString()} initial={{ opacity: 0, x: dir * 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -20 }} transition={{ duration: 0.22 }}
          className={cn("grid grid-cols-7", size === "lg" ? "gap-1.5" : "gap-y-1")}>
          {cells.map((d) => {
            const inMonth = d.getMonth() === cursor.getMonth();
            const dayItems = items.filter((it) => sameDay(new Date(it.date), d));
            const isSel = sameDay(d, selected);
            const isToday = sameDay(d, today);
            return (
              <button key={d.toISOString()} onClick={() => onSelect(d)} aria-pressed={isSel} aria-label={`${d.getDate()} มีกำหนดส่ง ${dayItems.length} รายการ`}
                className={cn("relative mx-auto flex cursor-pointer flex-col items-center justify-center rounded-xl text-sm transition",
                  size === "lg" ? "aspect-square w-full" : "size-10",
                  !inMonth && "text-muted/55",
                  isSel ? "btn-glow bg-brand font-semibold text-[#0c1a12]" : "hover:bg-panel-2",
                  isToday && !isSel && "ring-1 ring-brand/60")}>
                {d.getDate()}
                {dayItems.length > 0 && (
                  <span className="absolute bottom-1 flex gap-0.5">
                    {dayItems.slice(0, 3).map((it) => <span key={it.id} className="size-1 rounded-full" style={{ background: isSel ? "#0c1a12" : it.color }} />)}
                  </span>
                )}
              </button>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
