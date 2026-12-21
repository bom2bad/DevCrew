"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { ArrowUpRight, CircleCheck, Clock, FolderKanban, Timer } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { ActivityFeed } from "@/components/activity-feed";
import { Avatar, PageHeader, Progress } from "@/components/ui";
import { useStore } from "@/lib/store";
import { STATUS_LABEL } from "@/lib/types";
import { cn, daysUntil, dueLabel, dueTone, formatDate } from "@/lib/utils";

function CountUp({ to }: { to: number }) {
  const v = useMotionValue(0);
  const rounded = useTransform(v, (n) => Math.round(n));
  useEffect(() => {
    const c = animate(v, to, { duration: 0.8, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [to, v]);
  return <motion.span>{rounded}</motion.span>;
}

const TONE = {
  late: "bg-coral/15 text-coral",
  soon: "bg-amber/15 text-amber",
  ok: "bg-panel-2 text-muted",
  done: "bg-lime/15 text-lime",
};

// One orchestrated entrance for the whole page: children rise in sequence once.
const container = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
const item = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } } };

export default function DashboardPage() {
  const { db, me, myTeamIds } = useStore();
  const projects = db.projects.filter((p) => myTeamIds.includes(p.team_id));
  const projectIds = projects.map((p) => p.id);
  const tasks = db.tasks.filter((t) => projectIds.includes(t.project_id));

  const done = tasks.filter((t) => t.status === "done").length;
  const doing = tasks.filter((t) => t.status === "doing" || t.status === "review").length;
  const dueSoon = tasks.filter((t) => t.status !== "done" && daysUntil(t.due_date) <= 2).length;

  const myNext = tasks
    .filter((t) => t.assignee_id === me?.id && t.status !== "done")
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 5);

  const stats = [
    { label: "โปรเจกต์ทั้งหมด", value: projects.length, icon: FolderKanban, color: "text-violet" },
    { label: "งานเสร็จแล้ว", value: done, icon: CircleCheck, color: "text-lime" },
    { label: "กำลังดำเนินการ", value: doing, icon: Timer, color: "text-sky" },
    { label: "ใกล้ถึง/เลยกำหนด", value: dueSoon, icon: Clock, color: "text-amber" },
  ];

  return (
    <motion.div variants={container} initial="hidden" animate="show">
      <motion.div variants={item}>
        <PageHeader title={`สวัสดี ${me?.username}`} sub={`คุณมี ${myNext.length} งานที่ต้องทำ · ${dueSoon} งานในทีมใกล้ถึงกำหนด`} />
      </motion.div>

      {/* Stats: one compact strip, not four floating cards */}
      <motion.dl variants={item} className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-panel md:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, color }, i) => (
          <div key={label} className={cn("flex flex-col gap-1 p-5", i > 0 && "md:border-l", i % 2 === 1 && "border-l", i >= 2 && "border-t md:border-t-0", "border-line")}>
            <dt className="flex items-center gap-2 text-sm text-muted"><Icon className={cn("size-4", color)} aria-hidden />{label}</dt>
            <dd className="font-[family-name:var(--font-display)] text-4xl font-bold"><CountUp to={value} /></dd>
          </div>
        ))}
      </motion.dl>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-8">
          {/* My next tasks — the thing a student opens the app for */}
          <motion.section variants={item} aria-labelledby="next-h">
            <h2 id="next-h" className="mb-4 text-xl font-semibold">งานถัดไปของฉัน</h2>
            {myNext.length ? (
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
                {myNext.map((t) => {
                  const p = projects.find((x) => x.id === t.project_id)!;
                  const tone = dueTone(t.due_date);
                  return (
                    <li key={t.id}>
                      <Link href={`/projects/${p.id}?task=${t.id}`} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-panel-2">
                        <span className={cn("w-1 self-stretch rounded-full", tone === "late" ? "bg-coral" : tone === "soon" ? "bg-amber" : "bg-line")} aria-hidden />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{t.title}</p>
                          <p className="truncate text-sm text-muted">{p.name} · {STATUS_LABEL[t.status]}</p>
                        </div>
                        <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-medium", TONE[tone])}>{dueLabel(t.due_date)}</span>
                        <ArrowUpRight className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-lime" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-2xl border border-dashed border-line p-6 text-sm text-muted">ไม่มีงานค้างแล้ว งานใหม่ที่ทีมมอบหมายให้จะขึ้นที่นี่</p>
            )}
          </motion.section>

          {/* Project progress */}
          <motion.section variants={item} aria-labelledby="prog-h">
            <h2 id="prog-h" className="mb-4 text-xl font-semibold">ความคืบหน้าโปรเจกต์</h2>
            <div className="flex flex-col gap-3">
              {projects.map((p) => {
                const pt = tasks.filter((t) => t.project_id === p.id);
                const pct = pt.length ? (pt.filter((t) => t.status === "done").length / pt.length) * 100 : 0;
                const team = db.teams.find((t) => t.id === p.team_id);
                const members = db.team_members.filter((m) => m.team_id === p.team_id).map((m) => db.profiles.find((x) => x.id === m.user_id)!);
                return (
                  <Link key={p.id} href={`/projects/${p.id}`} className="group rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-violet/60">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold group-hover:text-lime">{p.name}</p>
                        <p className="text-sm text-muted">{team?.name} · ส่ง {formatDate(p.deadline)}</p>
                      </div>
                      <div className="flex -space-x-2">{members.slice(0, 3).map((m) => <Avatar key={m.id} user={m} size={26} />)}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1"><Progress value={pct} /></div>
                      <span className="w-10 text-right text-sm font-semibold tabular-nums">{Math.round(pct)}%</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </motion.section>
        </div>

        <motion.section variants={item} aria-labelledby="act-h" className="h-fit rounded-2xl border border-line bg-panel p-6 lg:sticky lg:top-10">
          <h2 id="act-h" className="mb-5 text-xl font-semibold">ความเคลื่อนไหวล่าสุด</h2>
          <ActivityFeed teamIds={myTeamIds} />
        </motion.section>
      </div>
    </motion.div>
  );
}
