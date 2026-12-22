"use client";

import { motion } from "motion/react";
import { CalendarDays, CircleCheck, Clock3, Folder, LayoutGrid, SquareKanban, Users, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useState } from "react";
import { ActivityFeed } from "@/components/activity-feed";
import { Mascot } from "@/components/brand";
import { KanbanBoard } from "@/components/kanban";
import { RoleFocus } from "@/components/role-focus";
import { TaskDrawer } from "@/components/task-drawer";
import { AddTaskModal } from "@/components/task-form";
import { Button, Panel, PanelTitle } from "@/components/ui";
import { MonthCalendar, ProjectCard, StatCard, useCalendarItems } from "@/components/widgets";
import { useStore } from "@/lib/store";
import type { TaskStatus } from "@/lib/types";
import { daysUntil, dueShort, greeting, sameDay } from "@/lib/utils";

/** Cumulative count of `dates` at 8 points across the last 28 days — feeds the sparklines. */
function series(dates: string[]) {
  return Array.from({ length: 8 }, (_, i) => {
    const cutoff = Date.now() - (7 - i) * 4 * 86_400_000;
    return dates.filter((d) => new Date(d).getTime() <= cutoff).length;
  });
}

// One orchestrated entrance for the page: sections rise in sequence, once.
const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } } };

function Dashboard() {
  const { db, me, myTeamIds } = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const calItems = useCalendarItems();
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const [adding, setAdding] = useState<TaskStatus | null>(null);

  const openTask = params.get("task");
  const setOpenTask = useCallback((id: string | null) => router.replace(id ? `/dashboard?task=${id}` : "/dashboard", { scroll: false }), [router]);

  const teams = db.teams.filter((t) => myTeamIds.includes(t.id));
  const projects = db.projects.filter((p) => myTeamIds.includes(p.team_id));
  const tasks = db.tasks.filter((t) => projects.some((p) => p.id === t.project_id));
  const open = tasks.filter((t) => t.status !== "done");
  const dueToday = open.filter((t) => daysUntil(t.due_date) === 0).length;
  const inReview = tasks.filter((t) => t.status === "review").length;
  const next = open.filter((t) => t.assignee_id === me?.id).sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  const newTeams = teams.filter((t) => daysUntil(t.created_at) >= -30).length;

  const dayItems = calItems.filter((it) => sameDay(new Date(it.date), selectedDay));
  const isToday = sameDay(selectedDay, new Date());

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="flex flex-col gap-5">
      {/* Hero */}
      <motion.section variants={item} className="hero-glow relative overflow-hidden rounded-2xl border border-line px-6 py-7 sm:px-8">
        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl font-bold tracking-tight sm:text-[2.1rem]">{greeting()}, {me?.username}</h1>
          <p className="mt-1.5 text-muted">วันนี้มี {dueToday} งานถึงกำหนดส่ง และ {inReview} งานรอรีวิว</p>
          {next ? (
            <div className="mt-5 flex flex-wrap items-center gap-4 rounded-xl border border-line bg-base/50 px-4 py-3 backdrop-blur sm:w-fit">
              <span className="relative flex size-2.5" aria-hidden>
                <span className="absolute inset-0 animate-ping rounded-full bg-danger/70 motion-reduce:hidden" />
                <span className="relative size-2.5 rounded-full bg-danger" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-muted">งานที่ใกล้กำหนดที่สุด · {dueShort(next.due_date)}</p>
                <p className="font-semibold">{next.title}</p>
              </div>
              <Button size="sm" onClick={() => setOpenTask(next.id)} className="sm:ml-6">ไปที่งาน</Button>
            </div>
          ) : (
            <p className="mt-5 text-sm text-brand-fg">ไม่มีงานค้างของคุณแล้ว</p>
          )}
        </div>
        <motion.div className="pointer-events-none absolute -bottom-2 right-4 hidden w-56 md:block lg:w-60"
          animate={{ y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
          <Mascot />
        </motion.div>
      </motion.section>

      {/* Stats */}
      <motion.div variants={item} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={<Users />} tint="bg-brand/12 text-brand-fg" value={teams.length} delta={newTeams ? `+${newTeams} เดือนนี้` : undefined} label="ทีมที่เข้าร่วม"
          spark={series(teams.map((t) => t.created_at))} sparkColor="var(--brand)" />
        <StatCard icon={<Folder />} tint="bg-accent/15 text-accent-fg" value={projects.length} label="โปรเจกต์ทั้งหมด"
          spark={series(projects.map((p) => tasks.filter((t) => t.project_id === p.id).map((t) => t.created_at).sort()[0] ?? p.deadline))} sparkColor="var(--accent)" />
        <StatCard icon={<CircleCheck />} tint="bg-brand/12 text-brand-fg" value={tasks.length - open.length} label="งานที่เสร็จแล้ว"
          spark={series(tasks.filter((t) => t.status === "done").map((t) => t.completed_at ?? t.due_date))} sparkColor="var(--brand)" />
        <StatCard icon={<Clock3 />} tint="bg-warn/15 text-warn-fg" value={tasks.filter((t) => t.status === "doing").length} label="งานที่กำลังทำ"
          spark={series(tasks.filter((t) => t.status === "doing" || t.status === "review").map((t) => t.created_at))} sparkColor="var(--warn)" />
      </motion.div>

      {/* What needs me: different for team leads and members */}
      <motion.div variants={item}><RoleFocus onOpen={setOpenTask} /></motion.div>

      {/* Board */}
      <motion.div variants={item}>
        <Panel aria-labelledby="board-h">
          <PanelTitle id="board-h" icon={<SquareKanban />} right={`${open.length} งานที่ยังเปิดอยู่`}>กระดานงาน</PanelTitle>
          <KanbanBoard tasks={tasks} onOpen={setOpenTask} onAdd={setAdding} />
          <p className="mt-4 text-xs text-muted">ลากการ์ดไปคอลัมน์อื่นได้ หรือกดปุ่ม ⋮ บนการ์ดเพื่อย้ายสถานะ</p>
        </Panel>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          <motion.div variants={item}>
            <Panel aria-labelledby="proj-h">
              <PanelTitle id="proj-h" icon={<LayoutGrid />} right={<Link href="/projects" className="hover:text-text">ความคืบหน้าคิดจากงานที่เสร็จในกระดาน</Link>}>โปรเจกต์ของฉัน</PanelTitle>
              <div className="grid gap-3 md:grid-cols-3">
                {projects.slice(0, 3).map((p) => <ProjectCard key={p.id} project={p} />)}
              </div>
              {!projects.length && <p className="text-sm text-muted">ยังไม่มีโปรเจกต์ <Link href="/projects" className="font-semibold text-brand-fg hover:underline">สร้างทีมหรือใส่โค้ดเข้าทีม</Link> เพื่อเริ่มต้น</p>}
            </Panel>
          </motion.div>
          <motion.div variants={item}>
            <Panel aria-labelledby="act-h">
              <PanelTitle id="act-h" icon={<Zap />} right={<Link href="/activity" className="hover:text-text">ดูทั้งหมด</Link>}>กิจกรรมล่าสุด</PanelTitle>
              <ActivityFeed teamIds={myTeamIds} limit={4} />
            </Panel>
          </motion.div>
        </div>

        <motion.div variants={item}>
          <Panel aria-labelledby="cal-h" className="h-full">
            <PanelTitle id="cal-h" icon={<CalendarDays />}>ปฏิทินกำหนดส่ง</PanelTitle>
            <MonthCalendar items={calItems} selected={selectedDay} onSelect={setSelectedDay} />
            <div className="mt-5 border-t border-line pt-4" aria-live="polite">
              <p className="mb-2.5 text-sm font-semibold">
                {isToday ? "กำหนดส่งวันนี้" : `กำหนดส่ง ${selectedDay.toLocaleDateString("th-TH", { day: "numeric", month: "short" })}`}
              </p>
              {dayItems.length ? (
                <ul className="flex flex-col gap-2">
                  {dayItems.map((it, i) => (
                    <motion.li key={it.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                      <Link href={it.href} className="flex items-center gap-2.5 rounded-lg bg-panel-2 px-3 py-2.5 text-sm transition hover:translate-x-0.5">
                        <span className="size-2 shrink-0 rounded-full" style={{ background: it.color }} aria-hidden />
                        <span className={it.done ? "text-muted line-through" : ""}>{it.title}</span>
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">ไม่มีกำหนดส่ง</p>}
            </div>
          </Panel>
        </motion.div>
      </div>

      <TaskDrawer taskId={openTask} onClose={() => setOpenTask(null)} />
      <AddTaskModal open={adding !== null} status={adding ?? "todo"} onClose={() => setAdding(null)} />
    </motion.div>
  );
}

export default function DashboardPage() {
  return <Suspense><Dashboard /></Suspense>;
}
