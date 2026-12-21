"use client";

import { ArrowLeft, Lock, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useState } from "react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { type BoardView, DoneList, ViewTabs } from "@/components/done-list";
import { KanbanBoard } from "@/components/kanban";
import { useToast } from "@/components/providers";
import { TaskDrawer } from "@/components/task-drawer";
import { AddTaskModal } from "@/components/task-form";
import { AvatarStack, Button, EmptyState, inputClass, PROJECT_BAR, ProjectPill, Panel, Progress } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { TaskStatus } from "@/lib/types";
import { cn, dueLabel, formatDate, projectProgress } from "@/lib/utils";

function ProjectBoard() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { db, me, roleIn, dispatch } = useStore();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [mine, setMine] = useState(false);
  const [adding, setAdding] = useState<TaskStatus | null>(null);

  const openTask = params.get("task");
  const view: BoardView = params.get("view") === "done" ? "done" : "board";
  const go = useCallback((v: BoardView, task: string | null) => {
    const q = new URLSearchParams();
    if (v === "done") q.set("view", "done");
    if (task) q.set("task", task);
    router.replace(q.size ? `/projects/${id}?${q}` : `/projects/${id}`, { scroll: false });
  }, [id, router]);
  const setOpenTask = useCallback((taskId: string | null) => go(view, taskId), [go, view]);
  const [confirming, setConfirming] = useState(false);

  const project = db.projects.find((p) => p.id === id);
  if (!project || !roleIn(project.team_id)) {
    return <EmptyState icon={<Lock className="size-6" />} title="ไม่พบโปรเจกต์นี้" text="โปรเจกต์อาจถูกลบ หรือคุณไม่ได้อยู่ในทีมที่เป็นเจ้าของโปรเจกต์"
      action={<Link href="/projects" className="text-sm font-semibold text-brand-fg hover:underline">ไปหน้าโปรเจกต์</Link>} />;
  }

  const team = db.teams.find((t) => t.id === project.team_id)!;
  const myRole = roleIn(team.id);
  const canManage = myRole === "owner" || myRole === "admin";
  const members = db.team_members.filter((m) => m.team_id === team.id).map((m) => db.profiles.find((p) => p.id === m.user_id)!);
  const all = db.tasks.filter((t) => t.project_id === id);
  const tasks = all.filter((t) => (!mine || t.assignee_id === me?.id) && t.title.toLowerCase().includes(query.trim().toLowerCase()));
  const { done, total, pct, status } = projectProgress(all);

  return (
    <>
      <Link href={`/teams/${team.id}`} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"><ArrowLeft className="size-4" />{team.name}</Link>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2"><ProjectPill status={status} /></div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{project.name}</h1>
          <p className="mt-1 text-muted">{project.description} · กำหนดส่ง {formatDate(project.deadline)} ({status === "done" ? "เสร็จแล้ว" : dueLabel(project.deadline)})</p>
        </div>
        <div className="flex items-center gap-4">
          <AvatarStack users={members} max={4} />
          <Button onClick={() => setAdding("todo")}><Plus className="size-4" />เพิ่มงาน</Button>
          {canManage && (
            <Button variant="danger" onClick={() => setConfirming(true)} aria-label="ลบโปรเจกต์" title="ลบโปรเจกต์" className="px-3">
              <Trash2 className="size-4" /><span className="hidden sm:inline">ลบโปรเจกต์</span>
            </Button>
          )}
        </div>
      </div>

      <Panel>
        <div className="mb-5 flex flex-wrap items-center gap-4">
          <div className="flex min-w-48 flex-1 items-center gap-3 sm:max-w-xs">
            <div className="flex-1"><Progress value={pct} color={PROJECT_BAR[status]} /></div>
            <span className="whitespace-nowrap text-sm text-muted">{done}/{total} งาน · {pct}%</span>
          </div>
          <div className="relative min-w-52 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <label htmlFor="q" className="sr-only">ค้นหางาน</label>
            <input id="q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหางาน" className={cn(inputClass, "pl-9")} />
          </div>
          <button aria-pressed={mine} onClick={() => setMine(!mine)}
            className={cn("min-h-11 cursor-pointer rounded-xl border border-line px-3 text-sm font-medium transition", mine ? "bg-brand/15 text-brand-fg" : "text-muted hover:text-text")}>
            เฉพาะงานของฉัน
          </button>
        </div>
        <ViewTabs view={view} onChange={(v) => go(v, null)} doneCount={tasks.filter((t) => t.status === "done").length} />
        {view === "board" ? <KanbanBoard tasks={tasks} onOpen={setOpenTask} onAdd={setAdding} /> : <DoneList tasks={tasks} onOpen={setOpenTask} />}
      </Panel>

      <TaskDrawer taskId={openTask} onClose={() => setOpenTask(null)} />
      <ConfirmDelete open={confirming} onClose={() => setConfirming(false)} title="ลบโปรเจกต์" name={project.name}
        consequences={[`งานทั้งหมด ${all.length} งานในโปรเจกต์นี้`, "ความคิดเห็นทั้งหมดในงานเหล่านั้น"]}
        onConfirm={() => {
          router.replace(`/teams/${team.id}`);
          dispatch({ type: "deleteProject", projectId: project.id });
          toast(`ลบโปรเจกต์ “${project.name}” แล้ว`);
        }} />
      <AddTaskModal open={adding !== null} status={adding ?? "todo"} projectId={id} onClose={() => setAdding(null)} />
    </>
  );
}

export default function ProjectPage() {
  return <Suspense><ProjectBoard /></Suspense>;
}
