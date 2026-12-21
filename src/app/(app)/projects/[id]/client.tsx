"use client";

import { ArrowLeft, Lock, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useState } from "react";
import { KanbanBoard } from "@/components/kanban";
import { useToast } from "@/components/providers";
import { TaskDrawer } from "@/components/task-drawer";
import { AvatarStack, Button, EmptyState, Field, inputClass, Modal, Progress } from "@/components/ui";
import { useStore } from "@/lib/store";
import { PRIORITY_LABEL, type Priority } from "@/lib/types";
import { cn, dueLabel } from "@/lib/utils";
import { fieldErrors, taskSchema } from "@/lib/validations";

const EMPTY = { title: "", description: "", priority: "medium" as Priority, due_date: "", assignee_id: null as string | null };

function ProjectBoard() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { db, me, roleIn, dispatch } = useStore();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [mine, setMine] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const openTask = params.get("task");
  const setOpenTask = useCallback((taskId: string | null) => {
    router.replace(taskId ? `/projects/${id}?task=${taskId}` : `/projects/${id}`, { scroll: false });
  }, [id, router]);

  const project = db.projects.find((p) => p.id === id);
  if (!project || !roleIn(project.team_id)) {
    return <EmptyState icon={<Lock className="size-6" />} title="ไม่พบโปรเจกต์นี้" text="โปรเจกต์อาจถูกลบ หรือคุณไม่ได้อยู่ในทีมที่เป็นเจ้าของโปรเจกต์"
      action={<Link href="/teams" className="text-sm font-semibold text-lime hover:underline">ไปหน้าทีม</Link>} />;
  }

  const team = db.teams.find((t) => t.id === project.team_id)!;
  const members = db.team_members.filter((m) => m.team_id === team.id).map((m) => db.profiles.find((p) => p.id === m.user_id)!);
  const all = db.tasks.filter((t) => t.project_id === id);
  const tasks = all.filter((t) => (!mine || t.assignee_id === me?.id) && t.title.toLowerCase().includes(query.trim().toLowerCase()));
  const pct = all.length ? (all.filter((t) => t.status === "done").length / all.length) * 100 : 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = taskSchema.safeParse(form);
    if (!r.success) return setErrors(fieldErrors(r.error));
    dispatch({ type: "createTask", projectId: id, ...r.data });
    toast(`เพิ่มงาน "${r.data.title}" แล้ว`);
    setForm(EMPTY);
    setErrors({});
    setOpen(false);
  };

  return (
    <>
      <Link href={`/teams/${team.id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"><ArrowLeft className="size-4" />{team.name}</Link>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{project.name}</h1>
          <p className="mt-1.5 text-muted">กำหนดส่งโปรเจกต์ {dueLabel(project.deadline)}</p>
        </div>
        <div className="flex items-center gap-4">
          <AvatarStack users={members} />
          <Button onClick={() => setOpen(true)}><Plus className="size-4" />เพิ่มงาน</Button>
        </div>
      </div>

      <div className="mb-6 flex items-center gap-3"><div className="max-w-xs flex-1"><Progress value={pct} /></div><span className="text-sm text-muted">เสร็จ {Math.round(pct)}%</span></div>

      {/* Toolbar */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <label htmlFor="q" className="sr-only">ค้นหางาน</label>
          <input id="q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหางาน" className={cn(inputClass, "pl-9")} />
        </div>
        <div role="group" aria-label="ตัวกรอง" className="flex rounded-xl border border-line bg-panel p-1">
          {[{ v: false, l: "ทั้งหมด" }, { v: true, l: "งานของฉัน" }].map((o) => (
            <button key={o.l} aria-pressed={mine === o.v} onClick={() => setMine(o.v)}
              className={cn("min-h-9 cursor-pointer rounded-lg px-3 text-sm font-medium transition", mine === o.v ? "bg-panel-2 text-text" : "text-muted hover:text-text")}>
              {o.l}
            </button>
          ))}
        </div>
        <p className="hidden text-sm text-muted md:block">ลากการ์ดเพื่อเปลี่ยนสถานะ หรือกดเพื่อดูรายละเอียด</p>
      </div>

      <KanbanBoard tasks={tasks} onOpen={setOpenTask} />
      <TaskDrawer taskId={openTask} onClose={() => setOpenTask(null)} />

      <Modal open={open} onClose={() => setOpen(false)} title="เพิ่มงานใหม่">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="ชื่องาน" error={errors.title}>
            {(fid, d) => <input id={fid} aria-describedby={d} aria-invalid={!!errors.title} className={inputClass} placeholder="เช่น ทำสไลด์นำเสนอ" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
          </Field>
          <Field label="รายละเอียด (ไม่บังคับ)">
            {(fid) => <textarea id={fid} rows={2} className={`${inputClass} py-2.5`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ผู้รับผิดชอบ">
              {(fid) => (
                <select id={fid} className={inputClass} value={form.assignee_id ?? ""} onChange={(e) => setForm({ ...form, assignee_id: e.target.value || null })}>
                  <option value="">ยังไม่มอบหมาย</option>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.username}</option>)}
                </select>
              )}
            </Field>
            <Field label="ความสำคัญ">
              {(fid) => (
                <select id={fid} className={inputClass} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
                  {Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              )}
            </Field>
          </div>
          <Field label="กำหนดส่ง" error={errors.due_date}>
            {(fid, d) => <input id={fid} type="date" aria-describedby={d} aria-invalid={!!errors.due_date} className={inputClass} value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />}
          </Field>
          <Button type="submit" className="mt-2">เพิ่มงาน</Button>
        </form>
      </Modal>
    </>
  );
}

export default function ProjectPage() {
  return <Suspense><ProjectBoard /></Suspense>;
}
