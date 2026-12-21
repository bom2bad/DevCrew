"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useState } from "react";
import { type BoardView, DoneList, ViewTabs } from "@/components/done-list";
import { KanbanBoard } from "@/components/kanban";
import { TaskDrawer } from "@/components/task-drawer";
import { AddTaskModal } from "@/components/task-form";
import { inputClass, PageHeader, Panel } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { TaskStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

function Board() {
  const { db, me, myTeamIds } = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const [mine, setMine] = useState(false);
  const [project, setProject] = useState<string>("all");
  const [adding, setAdding] = useState<TaskStatus | null>(null);

  // View and open task live in the URL, so "งานที่เสร็จแล้ว" can be linked and survives refresh.
  const openTask = params.get("task");
  const view: BoardView = params.get("view") === "done" ? "done" : "board";
  const go = useCallback((v: BoardView, task: string | null) => {
    const q = new URLSearchParams();
    if (v === "done") q.set("view", "done");
    if (task) q.set("task", task);
    router.replace(q.size ? `/board?${q}` : "/board", { scroll: false });
  }, [router]);
  const setOpenTask = useCallback((id: string | null) => go(view, id), [go, view]);

  const projects = db.projects.filter((p) => myTeamIds.includes(p.team_id));
  const tasks = db.tasks.filter((t) =>
    projects.some((p) => p.id === t.project_id) &&
    (project === "all" || t.project_id === project) &&
    (!mine || t.assignee_id === me?.id) &&
    t.title.toLowerCase().includes(query.trim().toLowerCase()));

  const chip = (active: boolean) => cn("min-h-9 cursor-pointer whitespace-nowrap rounded-lg px-3 text-sm font-medium transition", active ? "bg-brand/15 text-brand-fg" : "text-muted hover:text-text");

  return (
    <>
      <PageHeader title="กระดานงาน" sub="งานจากทุกโปรเจกต์ของคุณในที่เดียว" />
      <Panel>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <label htmlFor="q" className="sr-only">ค้นหางานในกระดาน</label>
            <input id="q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหางานในกระดาน" className={cn(inputClass, "pl-9")} />
          </div>
          <div role="group" aria-label="กรองตามโปรเจกต์" className="flex max-w-full overflow-x-auto rounded-xl border border-line p-1">
            <button aria-pressed={project === "all"} onClick={() => setProject("all")} className={chip(project === "all")}>ทุกโปรเจกต์</button>
            {projects.map((p) => <button key={p.id} aria-pressed={project === p.id} onClick={() => setProject(p.id)} className={chip(project === p.id)}>{p.name}</button>)}
          </div>
          <button aria-pressed={mine} onClick={() => setMine(!mine)} className={cn(chip(mine), "border border-line")}>เฉพาะงานของฉัน</button>
        </div>
        <ViewTabs view={view} onChange={(v) => go(v, null)} doneCount={tasks.filter((t) => t.status === "done").length} />
        {view === "board" ? (
          <>
            <KanbanBoard tasks={tasks} onOpen={setOpenTask} onAdd={setAdding} />
            <p className="mt-4 text-xs text-muted">ลากการ์ดไปคอลัมน์อื่นได้ หรือกดปุ่ม ⋮ บนการ์ดเพื่อย้ายสถานะ</p>
          </>
        ) : <DoneList tasks={tasks} onOpen={setOpenTask} />}
      </Panel>
      <TaskDrawer taskId={openTask} onClose={() => setOpenTask(null)} />
      <AddTaskModal open={adding !== null} status={adding ?? "todo"} projectId={project === "all" ? undefined : project} onClose={() => setAdding(null)} />
    </>
  );
}

export default function BoardPage() {
  return <Suspense><Board /></Suspense>;
}
