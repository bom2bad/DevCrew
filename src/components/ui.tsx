"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { PRIORITY_LABEL, PROJECT_STATUS_LABEL, STATUS_LABEL, type DerivedProjectStatus, type Priority, type Profile, type TaskStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ---------- Button ---------- */
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger"; size?: "md" | "sm" };

export function Button({ variant = "primary", size = "md", className, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold transition duration-200 ease-[var(--ease-out-soft)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50",
        size === "md" ? "min-h-11 px-4 text-sm" : "min-h-9 px-3 text-sm",
        variant === "primary" && "btn-glow bg-brand text-[#0c1a12] hover:brightness-110",
        variant === "ghost" && "border border-line bg-panel-2 text-text hover:border-accent/60",
        variant === "danger" && "border border-danger/40 text-danger-fg hover:bg-danger/10",
        className,
      )}
    />
  );
}

/* ---------- Panel: the rounded section container used everywhere ---------- */
export function Panel({ className, children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section {...rest} className={cn("rounded-2xl border border-line bg-panel p-5 sm:p-6", className)}>
      {children}
    </section>
  );
}

export function PanelTitle({ icon, children, right, id }: { icon?: React.ReactNode; children: React.ReactNode; right?: React.ReactNode; id?: string }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <h2 id={id} className="flex items-center gap-2.5 text-lg font-semibold">
        {icon && <span className="text-brand-fg [&>svg]:size-5" aria-hidden>{icon}</span>}
        {children}
      </h2>
      {right && <div className="text-sm text-muted">{right}</div>}
    </div>
  );
}

/* ---------- Form field with visible label + inline error ---------- */
export function Field({
  label, error, hint, children,
}: { label: string; error?: string; hint?: string; children: (id: string, describedBy?: string) => React.ReactNode }) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-text">{label}</label>
      {children(id, error || hint ? msgId : undefined)}
      <AnimatePresence initial={false} mode="wait">
        {error ? (
          <motion.p key="e" id={msgId} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-sm text-danger-fg">
            {error}
          </motion.p>
        ) : hint ? (
          <p key="h" id={msgId} className="text-sm text-muted">{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export const inputClass =
  "min-h-11 w-full rounded-xl border border-line bg-panel-2 px-3.5 text-base text-text placeholder:text-muted/85 transition focus:border-brand focus:outline-none aria-[invalid=true]:border-danger";

/* ---------- Avatar: pastel circle with initial, as in the mockup ---------- */
export function Avatar({ user, size = 28 }: { user?: Profile | null; size?: number }) {
  if (!user)
    return (
      <span title="ยังไม่มอบหมาย" style={{ width: size, height: size }} className="inline-grid shrink-0 place-items-center rounded-full border border-dashed border-line text-xs text-muted">?</span>
    );
  return (
    <span title={user.username} style={{ width: size, height: size, background: user.avatar_url ? `url("${user.avatar_url}") center / cover` : user.color, fontSize: size * 0.42 }}
      className="inline-grid shrink-0 place-items-center rounded-full font-bold text-[#1b1530] ring-2 ring-panel">
      {!user.avatar_url && user.username.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function AvatarStack({ users, max = 3, size = 26 }: { users: Profile[]; max?: number; size?: number }) {
  return (
    <div className="flex -space-x-1.5">
      {users.slice(0, max).map((u) => (
        // Only the inner circle moves, so the hover area stays still and does not flicker.
        <span key={u.id} className="group/avatar relative hover:z-10">
          <span className="pointer-events-none block transition duration-200 ease-[var(--ease-out-soft)] group-hover/avatar:-translate-y-1 group-hover/avatar:scale-110">
            <Avatar user={u} size={size} />
          </span>
          <span aria-hidden className="pointer-events-none absolute right-0 top-full mt-1 max-w-32 truncate rounded-md border border-line bg-panel px-2 py-0.5 text-xs text-text opacity-0 shadow-lg transition group-hover/avatar:opacity-100">{u.username}</span>
        </span>
      ))}
      {users.length > max && (
        <span style={{ width: size, height: size }} className="inline-grid place-items-center rounded-full bg-panel-2 text-xs text-muted ring-2 ring-panel">+{users.length - max}</span>
      )}
    </div>
  );
}

/* ---------- Chips ---------- */
const PRIORITY_CHIP: Record<Priority, string> = {
  low: "bg-brand/12 text-brand-fg",
  medium: "bg-warn/14 text-warn-fg",
  high: "bg-danger/14 text-danger-fg",
};
export function PriorityChip({ priority }: { priority: Priority }) {
  return <span className={cn("whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", PRIORITY_CHIP[priority])}>{PRIORITY_LABEL[priority]}</span>;
}

const STATUS_PILL: Record<TaskStatus, string> = {
  todo: "bg-accent/15 text-accent-fg",
  doing: "bg-accent/15 text-accent-fg",
  review: "bg-warn/15 text-warn-fg",
  done: "bg-brand/15 text-brand-fg",
};
export function StatusPill({ status }: { status: TaskStatus }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_PILL[status])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />{STATUS_LABEL[status]}
    </span>
  );
}

const PROJECT_PILL: Record<DerivedProjectStatus, string> = {
  not_started: "bg-info/12 text-info-fg",
  in_progress: "bg-accent/15 text-accent-fg",
  done: "bg-brand/15 text-brand-fg",
};
export const PROJECT_BAR: Record<DerivedProjectStatus, string> = {
  not_started: "var(--info)",
  in_progress: "var(--accent)",
  done: "var(--brand)",
};
export function ProjectPill({ status }: { status: DerivedProjectStatus }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", PROJECT_PILL[status])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />{PROJECT_STATUS_LABEL[status]}
    </span>
  );
}

/* ---------- Modal (Esc to close, animated, bottom sheet on mobile) ---------- */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Callers often pass a new onClose on every render. Keep the latest one in a ref so the effect
  // below runs only when the modal opens. (It used to re-run on every keystroke and pull focus back
  // to the first field, which on iOS fought the date picker and froze the page.)
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    // Focus the first text field once. Never a date/select field: on phones that opens a picker by itself.
    const t = setTimeout(() => ref.current?.querySelector<HTMLElement>("input:not([type=date]):not([type=hidden]),textarea")?.focus(), 60);
    return () => { window.removeEventListener("keydown", onKey); clearTimeout(t); };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.div
            ref={ref} role="dialog" aria-modal="true" aria-label={title} data-modal
            initial={{ opacity: 0, y: 40, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.98 }}
            className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-panel p-6 shadow-2xl shadow-black/40 sm:rounded-3xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-semibold">{title}</h2>
              <button onClick={onClose} aria-label="ปิด" className="grid size-10 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-panel-2 hover:text-text">
                <X className="size-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Empty state: always points to the next action ---------- */
export function EmptyState({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-accent/15 text-accent-fg">{icon}</div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="max-w-sm text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}

/* ---------- Page header ---------- */
export function PageHeader({ title, sub, action }: { title: string; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------- Animated progress bar ---------- */
export function Progress({ value, color = "var(--brand)" }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-line/70" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${value}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  );
}
