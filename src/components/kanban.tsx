"use client";

import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, MessageSquare } from "lucide-react";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { STATUS_LABEL, type Task, type TaskStatus } from "@/lib/types";
import { cn, dueLabel, dueTone } from "@/lib/utils";
import { useToast } from "./providers";
import { Avatar } from "./ui";

const COLUMNS: { id: TaskStatus; dot: string }[] = [
  { id: "todo", dot: "bg-muted" },
  { id: "doing", dot: "bg-sky" },
  { id: "review", dot: "bg-violet" },
  { id: "done", dot: "bg-lime" },
];

const PRIORITY_BAR = { high: "bg-coral", medium: "bg-amber", low: "bg-sky" } as const;
const TONE_TEXT = { late: "text-coral", soon: "text-amber", ok: "text-muted", done: "text-lime" } as const;

function CardBody({ task, dragging }: { task: Task; dragging?: boolean }) {
  const { db } = useStore();
  const assignee = db.profiles.find((p) => p.id === task.assignee_id);
  const comments = db.comments.filter((c) => c.task_id === task.id).length;
  const tone = dueTone(task.due_date, task.status === "done");
  return (
    <div className={cn("relative overflow-hidden rounded-xl border border-line bg-panel-2 p-4 pl-5 text-left", dragging && "rotate-[2deg] scale-[1.03] border-lime shadow-2xl shadow-black/50")}>
      <span className={cn("absolute inset-y-3 left-0 w-1 rounded-r-full", PRIORITY_BAR[task.priority])} aria-hidden />
      <p className={cn("font-medium leading-snug", task.status === "done" && "text-muted line-through decoration-line")}>{task.title}</p>
      <div className="mt-3 flex items-center gap-3 text-xs">
        <span className={cn("inline-flex items-center gap-1 whitespace-nowrap", TONE_TEXT[tone])}>
          <CalendarClock className="size-3.5" aria-hidden />{task.status === "done" ? "เสร็จแล้ว" : dueLabel(task.due_date)}
        </span>
        {comments > 0 && <span className="inline-flex items-center gap-1 text-muted"><MessageSquare className="size-3.5" aria-hidden />{comments}</span>}
        <span className="ml-auto"><Avatar user={assignee} size={24} /></span>
      </div>
    </div>
  );
}

function DraggableCard({ task, onOpen }: { task: Task; onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  return (
    <motion.li
      layout
      layoutId={task.id}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: isDragging ? 0.35 : 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
    >
      <button
        ref={setNodeRef}
        {...listeners}
        {...attributes}
        onClick={() => onOpen(task.id)}
        aria-label={`${task.title} — ${STATUS_LABEL[task.status]}. กด Enter เพื่อเปิด ลากเพื่อย้ายสถานะ`}
        className="block w-full cursor-grab touch-none rounded-xl transition-transform duration-200 hover:-translate-y-0.5 active:cursor-grabbing"
      >
        <CardBody task={task} />
      </button>
    </motion.li>
  );
}

function Column({ status, dot, tasks, onOpen }: { status: TaskStatus; dot: string; tasks: Task[]; onOpen: (id: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={STATUS_LABEL[status]}
      className={cn(
        "flex w-[82vw] shrink-0 snap-start flex-col rounded-2xl border bg-panel/70 p-3 transition-colors duration-200 sm:w-72 xl:w-auto",
        isOver ? "border-lime/70 bg-lime/[0.04]" : "border-line",
      )}
    >
      <header className="mb-3 flex items-center gap-2 px-1.5 pt-1">
        <span className={cn("size-2.5 rounded-full", dot)} aria-hidden />
        <h2 className="text-[15px] font-semibold">{STATUS_LABEL[status]}</h2>
        <motion.span key={tasks.length} initial={{ scale: 1.4 }} animate={{ scale: 1 }} className="ml-auto rounded-full bg-ink px-2 text-xs tabular-nums text-muted">
          {tasks.length}
        </motion.span>
      </header>
      <ul className="flex min-h-24 flex-1 flex-col gap-2.5">
        <AnimatePresence mode="popLayout">
          {tasks.map((t) => <DraggableCard key={t.id} task={t} onOpen={onOpen} />)}
        </AnimatePresence>
        {!tasks.length && <li className="grid flex-1 place-items-center rounded-xl border border-dashed border-line p-4 text-center text-xs text-muted">ลากการ์ดมาวางที่นี่</li>}
      </ul>
    </section>
  );
}

export function KanbanBoard({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    // distance > 0 so a plain click still opens the card
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const onStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const to = e.over?.id as TaskStatus | undefined;
    const task = tasks.find((t) => t.id === e.active.id);
    if (!to || !task || task.status === to) return;
    dispatch({ type: "moveTask", taskId: task.id, status: to });
    toast(`ย้ายไป "${STATUS_LABEL[to]}" แล้ว`);
  };

  const active = tasks.find((t) => t.id === activeId);

  return (
    <DndContext sensors={sensors} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setActiveId(null)}>
      <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0 xl:mx-0 xl:grid xl:grid-cols-4 xl:overflow-visible xl:px-0">
        {COLUMNS.map((c) => (
          <Column key={c.id} status={c.id} dot={c.dot} tasks={tasks.filter((t) => t.status === c.id)} onOpen={onOpen} />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
        {active && <CardBody task={active} dragging />}
      </DragOverlay>
    </DndContext>
  );
}
