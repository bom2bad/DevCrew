"use client";

import { FolderPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { PRIORITY_LABEL, STATUS_LABEL, type Priority, type TaskStatus } from "@/lib/types";
import { toDateInput } from "@/lib/utils";
import { fieldErrors, taskSchema } from "@/lib/validations";
import { useToast } from "./providers";
import { Button, EmptyState, Field, inputClass, Modal } from "./ui";

/** "Add task" dialog. Pass projectId to lock it to one project; otherwise the user picks one. */
export function AddTaskModal({ open, onClose, status = "todo", projectId }: { open: boolean; onClose: () => void; status?: TaskStatus; projectId?: string }) {
  // The form lives in its own component: Modal only mounts children while open,
  // so every opening starts from a fresh, empty form.
  return (
    <Modal open={open} onClose={onClose} title={`เพิ่มงานใน "${STATUS_LABEL[status]}"`}>
      <TaskForm onClose={onClose} status={status} projectId={projectId} />
    </Modal>
  );
}

function TaskForm({ onClose, status, projectId }: { onClose: () => void; status: TaskStatus; projectId?: string }) {
  const { db, myTeamIds, act } = useStore();
  const toast = useToast();
  const projects = db.projects.filter((p) => myTeamIds.includes(p.team_id));
  const blank = () => ({ project: projectId ?? projects[0]?.id ?? "", title: "", description: "", priority: "medium" as Priority, due_date: toDateInput(new Date(Date.now() + 3 * 86_400_000).toISOString()), assignee_id: null as string | null });
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const project = db.projects.find((p) => p.id === form.project);
  const members = project ? db.team_members.filter((m) => m.team_id === project.team_id).map((m) => db.profiles.find((p) => p.id === m.user_id)!) : [];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.project) return setErrors({ project: "เลือกโปรเจกต์ก่อน" });
    const r = taskSchema.safeParse(form);
    if (!r.success) return setErrors(fieldErrors(r.error));
    setBusy(true);
    const problem = await act({ type: "createTask", projectId: form.project, status, ...r.data });
    setBusy(false);
    if (problem) return toast(problem, true);
    toast(`เพิ่มงาน "${r.data.title}" แล้ว`);
    onClose();
  };

  if (!projects.length) {
    return <EmptyState icon={<FolderPlus className="size-6" />} title="ยังไม่มีโปรเจกต์" text="งานทุกงานอยู่ในโปรเจกต์ สร้างทีมและโปรเจกต์ก่อน แล้วค่อยเพิ่มงาน"
      action={<Link href="/projects" onClick={onClose} className="text-sm font-semibold text-brand-fg hover:underline">ไปหน้าโปรเจกต์</Link>} />;
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {!projectId && (
          <Field label="โปรเจกต์" error={errors.project}>
            {(id, d) => (
              <select id={id} aria-describedby={d} className={inputClass} value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value, assignee_id: null })}>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
          </Field>
        )}
        <Field label="ชื่องาน" error={errors.title}>
          {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.title} className={inputClass} maxLength={120} placeholder="เช่น ทำสไลด์นำเสนอ" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
        </Field>
        <Field label="รายละเอียด (ไม่บังคับ)">
          {(id) => <textarea id={id} rows={2} maxLength={500} className={`${inputClass} py-2.5`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="ผู้รับผิดชอบ">
            {(id) => (
              <select id={id} className={inputClass} value={form.assignee_id ?? ""} onChange={(e) => setForm({ ...form, assignee_id: e.target.value || null })}>
                <option value="">ยังไม่มอบหมาย</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.username}</option>)}
              </select>
            )}
          </Field>
          <Field label="ความสำคัญ">
            {(id) => (
              <select id={id} className={inputClass} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
                {Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            )}
          </Field>
          <Field label="กำหนดส่ง" error={errors.due_date}>
            {(id, d) => <input id={id} type="date" aria-describedby={d} aria-invalid={!!errors.due_date} className={inputClass} value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />}
          </Field>
        </div>
        <Button type="submit" disabled={busy} className="mt-2">เพิ่มงาน</Button>
    </form>
  );
}
