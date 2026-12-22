"use client";

import { AnimatePresence, motion } from "motion/react";
import { Send, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { moveBlockReason, useStore, type Action } from "@/lib/store";
import { PRIORITY_LABEL, STATUS_LABEL, type Priority, type TaskStatus } from "@/lib/types";
import { dueLabel, formatDate, timeAgo, toDateInput } from "@/lib/utils";
import { commentSchema, dateSchema } from "@/lib/validations";
import { useToast } from "./providers";
import { ReviewSection } from "./submission";
import { Avatar, Button, inputClass, StatusPill } from "./ui";

const selectClass = "min-h-10 w-full cursor-pointer rounded-lg border border-line bg-panel-2 px-3 text-sm";

export function TaskDrawer({ taskId, onClose }: { taskId: string | null; onClose: () => void }) {
  const { db, me, roleIn, act } = useStore();
  const toast = useToast();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // A half-written comment belongs to one task: clear it when another task opens.
  const [draftFor, setDraftFor] = useState(taskId);
  if (taskId && taskId !== draftFor) {
    setDraftFor(taskId);
    setText("");
    setError("");
  }

  const task = db.tasks.find((t) => t.id === taskId);
  const project = task && db.projects.find((p) => p.id === task.project_id);
  const role = project ? roleIn(project.team_id) : null;
  const members = project ? db.team_members.filter((m) => m.team_id === project.team_id).map((m) => db.profiles.find((p) => p.id === m.user_id)!) : [];
  const comments = db.comments.filter((c) => c.task_id === taskId);

  useEffect(() => {
    if (!taskId) return;
    // A modal opened on top of the drawer (e.g. image preview) closes first; Esc again closes the drawer.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("[data-modal]") && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [taskId, onClose]);

  /** Saves a change and says so, or says why it was not saved. */
  const save = async (action: Action, done?: string) => {
    const problem = await act(action);
    if (problem ?? done) toast((problem ?? done)!);
    return !problem;
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = commentSchema.safeParse({ content: text });
    if (!r.success) return setError(r.error.issues[0].message);
    setBusy(true);
    const problem = await act({ type: "comment", taskId: taskId!, content: r.data.content });
    setBusy(false);
    if (problem) return setError(problem);
    setText("");
    setError("");
  };

  return (
    <AnimatePresence>
      {task && project && (
        <motion.div className="fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.aside
            role="dialog" aria-modal="true" aria-label={task.title}
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 320, damping: 34 }}
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-panel shadow-2xl shadow-black/50"
          >
            <header className="flex items-start gap-3 border-b border-line p-6">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm text-muted"><StatusPill status={task.status} /><span className="truncate">{project.name}</span></div>
                <h2 className="mt-2 text-xl font-semibold leading-snug">{task.title}</h2>
              </div>
              <button onClick={onClose} aria-label="ปิด" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-panel-2 hover:text-text"><X className="size-5" /></button>
            </header>

            <div className="flex-1 overflow-y-auto p-6">
              {task.description && <p className="mb-6 text-[15px] leading-relaxed text-muted">{task.description}</p>}

              <ReviewSection key={task.id} task={task} />

              <dl className="grid grid-cols-[104px_1fr] items-center gap-x-4 gap-y-3 text-sm">
                <dt className="text-muted">สถานะ</dt>
                <dd>
                  <select aria-label="สถานะ" value={task.status} className={selectClass}
                    onChange={(e) => save({ type: "moveTask", taskId: task.id, status: e.target.value as TaskStatus }, "อัปเดตสถานะแล้ว")}>
                    {/* "รอรีวิว" and "เสร็จสิ้น" are reached through submit / approve, so they can't be picked here */}
                    {(Object.entries(STATUS_LABEL) as [TaskStatus, string][]).map(([k, v]) => (
                      <option key={k} value={k} disabled={!!moveBlockReason(db, task, k, me?.id ?? null)}>{v}</option>
                    ))}
                  </select>
                </dd>
                <dt className="text-muted">ผู้รับผิดชอบ</dt>
                <dd>
                  <select aria-label="ผู้รับผิดชอบ" value={task.assignee_id ?? ""} className={selectClass}
                    onChange={(e) => save({ type: "updateTask", taskId: task.id, patch: { assignee_id: e.target.value || null } })}>
                    <option value="">ยังไม่มอบหมาย</option>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.username}</option>)}
                  </select>
                </dd>
                <dt className="text-muted">ความสำคัญ</dt>
                <dd>
                  <select aria-label="ความสำคัญ" value={task.priority} className={selectClass}
                    onChange={(e) => save({ type: "updateTask", taskId: task.id, patch: { priority: e.target.value as Priority } })}>
                    {Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </dd>
                <dt className="text-muted">กำหนดส่ง</dt>
                <dd>
                  <input type="date" aria-label="กำหนดส่ง" value={toDateInput(task.due_date)} className={selectClass}
                    onChange={(e) => dateSchema.safeParse(e.target.value).success && save({ type: "updateTask", taskId: task.id, patch: { due_date: new Date(e.target.value + "T12:00:00").toISOString() } })} />
                </dd>
              </dl>
              <p className="mt-2 text-right text-xs text-muted">{formatDate(task.due_date)} · {task.status === "done" ? "เสร็จแล้ว" : dueLabel(task.due_date)}</p>

              <h3 className="mb-4 mt-8 font-semibold">ความคิดเห็น ({comments.length})</h3>
              <ul className="flex flex-col gap-4">
                <AnimatePresence initial={false}>
                  {comments.map((c) => {
                    const u = db.profiles.find((p) => p.id === c.user_id);
                    return (
                      <motion.li key={c.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
                        <Avatar user={u} size={30} />
                        <div className="min-w-0 flex-1 rounded-xl rounded-tl-sm bg-panel-2 px-3.5 py-2.5">
                          <p className="text-xs text-muted"><b className="text-text">{u?.username}</b> · {timeAgo(c.created_at)}</p>
                          <p className="mt-0.5 text-sm">{c.content}</p>
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
                {!comments.length && <li className="text-sm text-muted">ยังไม่มีความคิดเห็น ถามหรืออัปเดตงานให้ทีมรู้ได้ที่นี่</li>}
              </ul>
            </div>

            <footer className="border-t border-line p-4">
              <form onSubmit={send} className="flex gap-2">
                <label htmlFor="cmt" className="sr-only">เขียนความคิดเห็น</label>
                <input id="cmt" value={text} onChange={(e) => { setText(e.target.value); setError(""); }} placeholder="เขียนความคิดเห็น…" className={inputClass} aria-invalid={!!error} />
                <Button type="submit" disabled={busy} aria-label="ส่งความคิดเห็น" className="px-3"><Send className="size-4" /></Button>
              </form>
              {error && <p role="alert" className="mt-1.5 text-sm text-danger-fg">{error}</p>}
              {(role === "owner" || role === "admin") && (
                <Button variant="danger" className="mt-3 w-full" onClick={async () => { if (confirm(`ลบงาน "${task.title}"? กู้คืนไม่ได้`) && await save({ type: "deleteTask", taskId: task.id }, "ลบงานแล้ว")) onClose(); }}>
                  <Trash2 className="size-4" />ลบงาน
                </Button>
              )}
            </footer>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
