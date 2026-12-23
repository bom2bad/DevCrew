"use client";

import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { AnimatePresence, motion } from "motion/react";
import { Check, Clock3, EllipsisVertical, MessageSquare, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { moveBlockReason, useStore } from "@/lib/store";
import { STATUS_LABEL, type Task, type TaskStatus } from "@/lib/types";
import { cn, dueShort, dueTone } from "@/lib/utils";
import { useToast } from "./providers";
import { CardReviewBadge } from "./submission";
import { Avatar, PriorityChip, StatusPill } from "./ui";

const COLUMNS: TaskStatus[] = ["todo", "doing", "review", "done"];
const DUE_TEXT = { late: "text-danger-fg", soon: "text-warn-fg", ok: "text-muted", done: "text-muted" } as const;

function CardBody({ task, dragging }: { task: Task; dragging?: boolean }) {
  const { db } = useStore();
  const assignee = db.profiles.find((p) => p.id === task.assignee_id);
  const project = db.projects.find((p) => p.id === task.project_id);
  const comments = db.comments.filter((c) => c.task_id === task.id).length;
  const done = task.status === "done";
  const tone = dueTone(task.due_date, done);
  return (
    <div className={cn("rounded-xl border border-line bg-panel p-3.5 pr-9 text-left transition-colors", dragging && "rotate-[2deg] scale-[1.03] border-brand/70 shadow-2xl shadow-black/50")}>
      <p className={cn("text-[15px] font-medium leading-snug", done && "text-muted line-through decoration-muted/60")}>{task.title}</p>
      <p className="mt-0.5 truncate text-xs text-muted">{project?.name}</p>
      <div className="mt-2 empty:hidden"><CardReviewBadge task={task} /></div>
      <div className="-mr-5 mt-3 flex flex-wrap items-center gap-2 text-xs">
        <Avatar user={assignee} size={24} />
        <PriorityChip priority={task.priority} />
        {comments > 0 && <span className="inline-flex items-center gap-1 text-muted"><MessageSquare className="size-3.5" aria-hidden />{comments}</span>}
        <span className={cn("ml-auto inline-flex items-center gap-1 whitespace-nowrap", DUE_TEXT[tone])}>
          {done ? <Check className="size-3.5" aria-hidden /> : <Clock3 className="size-3.5" aria-hidden />}
          {dueShort(task.due_date)}
        </span>
      </div>
    </div>
  );
}

/**
 * One place that decides what a drag or menu move does. Moves into "รอรีวิว"/"เสร็จสิ้น" are part of the
 * review workflow, so instead of moving the card we open it where the user can submit or review.
 */
function useMove(onOpen: (id: string) => void) {
  const { db, me, act } = useStore();
  const toast = useToast();
  return (task: Task, to: TaskStatus) => {
    const reason = moveBlockReason(db, task, to, me?.id ?? null);
    if (!reason) {
      act({ type: "moveTask", taskId: task.id, status: to }).then((problem) => toast(problem ?? `ย้ายไป "${STATUS_LABEL[to]}" แล้ว`, !!problem));
      return;
    }
    toast(reason, true);
    if (to === "review" || to === "done" || task.status === "review") onOpen(task.id);
  };
}

/* ⋮ menu: the non-drag way to change status (also keyboard friendly) */
function CardMenu({ task, onOpen }: { task: Task; onOpen: (id: string) => void }) {
  const { db, roleIn, act } = useStore();
  const toast = useToast();
  const move = useMove(onOpen);
  const role = roleIn(db.projects.find((p) => p.id === task.project_id)?.team_id ?? "");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const remove = () => {
    setOpen(false);
    if (confirm(`ลบงาน "${task.title}"? กู้คืนไม่ได้`)) act({ type: "deleteTask", taskId: task.id }).then((problem) => toast(problem ?? "ลบงานแล้ว", !!problem));
  };

  return (
    <div ref={ref} className="absolute right-1.5 top-2">
      <button onClick={() => setOpen((o) => !o)} aria-label={`ตัวเลือกของ ${task.title}`} aria-expanded={open}
        className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-panel-2 hover:text-text">
        <EllipsisVertical className="size-4" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, scale: 0.95, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: -4 }} transition={{ duration: 0.14 }}
            onAnimationComplete={() => open && ref.current?.querySelector("[role=menu]")?.scrollIntoView({ block: "nearest", behavior: "smooth" })} // a short column would cut it off
            className="absolute right-0 z-20 mt-1 w-48 scroll-mb-24 origin-top-right rounded-xl border border-line bg-panel p-1.5 shadow-2xl shadow-black/40">
            <button role="menuitem" onClick={() => { setOpen(false); onOpen(task.id); }} className="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm hover:bg-panel-2">เปิดรายละเอียด</button>
            <p className="px-3 pb-1 pt-2 text-xs text-muted">ย้ายไปที่</p>
            {COLUMNS.filter((s) => s !== task.status).map((s) => (
              <button key={s} role="menuitem" onClick={() => { setOpen(false); move(task, s); }}
                className="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm hover:bg-panel-2">
                {STATUS_LABEL[s]}
              </button>
            ))}
            {(role === "owner" || role === "admin") && (
              <button role="menuitem" onClick={remove} className="mt-1.5 flex w-full cursor-pointer items-center gap-2 rounded-lg border-t border-line px-3 py-2 text-left text-sm text-danger-fg hover:bg-danger/10">
                <Trash2 className="size-4" aria-hidden />ลบงาน
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DraggableCard({ task, onOpen }: { task: Task; onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  return (
    <motion.li layout layoutId={task.id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: isDragging ? 0.35 : 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="relative">
      <button ref={setNodeRef} {...listeners} {...attributes} onClick={() => onOpen(task.id)}
        aria-label={`${task.title}, ${STATUS_LABEL[task.status]}. กด Enter เพื่อเปิด หรือ Space แล้วใช้ลูกศรเพื่อย้ายสถานะ`}
        className="block w-full cursor-grab touch-manipulation rounded-xl transition-transform duration-200 hover:-translate-y-0.5 active:cursor-grabbing [&:hover>div]:border-accent/50">
        <CardBody task={task} />
      </button>
      <CardMenu task={task} onOpen={onOpen} />
    </motion.li>
  );
}

function Column({ status, tasks, onOpen, onAdd }: { status: TaskStatus; tasks: Task[]; onOpen: (id: string) => void; onAdd?: (s: TaskStatus) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} aria-label={STATUS_LABEL[status]}
      className={cn("flex w-[80vw] shrink-0 snap-start flex-col rounded-2xl border p-3 transition-colors duration-200 sm:w-72 xl:w-auto",
        isOver ? "border-brand/60 bg-brand/[0.06]" : "border-transparent bg-panel-2")}>
      <header className="mb-3 flex items-center gap-2 px-1 pt-0.5">
        <StatusPill status={status} />
        <motion.span key={tasks.length} initial={{ scale: 1.5 }} animate={{ scale: 1 }} className="text-sm tabular-nums text-muted">{tasks.length}</motion.span>
      </header>
      <ul className="flex min-h-20 flex-1 flex-col gap-2.5">
        <AnimatePresence mode="popLayout">
          {tasks.map((t) => <DraggableCard key={t.id} task={t} onOpen={onOpen} />)}
        </AnimatePresence>
        {!tasks.length && <li className="grid flex-1 place-items-center rounded-xl border border-dashed border-line p-4 text-center text-xs text-muted">ลากการ์ดมาวางที่นี่</li>}
      </ul>
      {onAdd && (
        <button onClick={() => onAdd(status)} className="mt-3 inline-flex min-h-9 w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-muted transition hover:border-brand/50 hover:text-text">
          <Plus className="size-4" aria-hidden />เพิ่มงาน
        </button>
      )}
    </section>
  );
}

export function KanbanBoard({ tasks, onOpen, onAdd }: { tasks: Task[]; onOpen: (id: string) => void; onAdd?: (s: TaskStatus) => void }) {
  const move = useMove(onOpen);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), // a plain click still opens the card
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }), // press and hold to drag; a swipe scrolls
    useSensor(KeyboardSensor, { keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] } }), // Enter is left to open the card
  );

  const onStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const to = e.over?.id as TaskStatus | undefined;
    const task = tasks.find((t) => t.id === e.active.id);
    if (!to || !task || task.status === to) return;
    move(task, to);
  };
  const active = tasks.find((t) => t.id === activeId);

  return (
    <DndContext sensors={sensors} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setActiveId(null)}>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 xl:grid xl:grid-cols-4 xl:overflow-visible">
        {COLUMNS.map((s) => (
          <Column key={s} status={s} tasks={tasks.filter((t) => t.status === s)} onOpen={onOpen}
            onAdd={s === "todo" || s === "doing" ? onAdd : undefined} /> // review and done are only reached through submit / approve
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
        {active && <CardBody task={active} dragging />}
      </DragOverlay>
    </DndContext>
  );
}
