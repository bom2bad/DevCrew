"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ---------- Button ---------- */
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" };

export function Button({ variant = "primary", className, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition duration-200 ease-[var(--ease-out-soft)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-lime text-ink hover:bg-[#d4ff4a]",
        variant === "ghost" && "border border-line bg-panel text-text hover:border-violet hover:bg-panel-2",
        variant === "danger" && "border border-coral/40 text-coral hover:bg-coral/10",
        className,
      )}
    />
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
          <motion.p key="e" id={msgId} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-sm text-coral">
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
  "min-h-11 w-full rounded-xl border border-line bg-ink px-3.5 text-base text-text placeholder:text-muted/70 transition focus:border-lime focus:outline-none aria-[invalid=true]:border-coral";

/* ---------- Avatar ---------- */
export function Avatar({ user, size = 32 }: { user?: Profile | null; size?: number }) {
  if (!user)
    return (
      <span title="ยังไม่มีผู้รับผิดชอบ" style={{ width: size, height: size }} className="inline-grid shrink-0 place-items-center rounded-full border border-dashed border-line text-xs text-muted">
        ?
      </span>
    );
  return (
    <span
      title={user.username}
      style={{ width: size, height: size, background: user.color, fontSize: size * 0.42 }}
      className="inline-grid shrink-0 place-items-center rounded-full font-semibold text-ink ring-2 ring-panel"
    >
      {user.username.slice(0, 1)}
    </span>
  );
}

export function AvatarStack({ users, max = 4 }: { users: Profile[]; max?: number }) {
  return (
    <div className="flex -space-x-2">
      {users.slice(0, max).map((u) => <Avatar key={u.id} user={u} size={28} />)}
      {users.length > max && (
        <span className="inline-grid size-7 place-items-center rounded-full bg-panel-2 text-xs text-muted ring-2 ring-panel">+{users.length - max}</span>
      )}
    </div>
  );
}

/* ---------- Modal (focus trap-lite, Esc to close, animated) ---------- */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => ref.current?.querySelector<HTMLElement>("input,textarea,select,button")?.focus(), 60);
    return () => { window.removeEventListener("keydown", onKey); clearTimeout(t); };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink/70 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            className="relative w-full max-w-lg rounded-t-3xl border border-line bg-panel p-6 shadow-2xl shadow-black/40 sm:rounded-3xl"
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
      <div className="grid size-12 place-items-center rounded-2xl bg-violet-soft text-violet">{icon}</div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="max-w-sm text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}

/* ---------- Page header ---------- */
export function PageHeader({ title, sub, action }: { title: string; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {sub && <p className="mt-1.5 text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------- Animated progress bar ---------- */
export function Progress({ value, color = "var(--color-lime)" }: { value: number; color?: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-ink" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${value}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  );
}
