import type { DerivedProjectStatus, Task } from "./types";

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Whole days from today until the given date (negative = overdue). */
export function daysUntil(iso: string) {
  return Math.round((startOfDay(new Date(iso)) - startOfDay(new Date())) / 86_400_000);
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "short" });
}

/** Short due label used on cards: "วันนี้", "พรุ่งนี้" or "24 ธ.ค." */
export function dueShort(iso: string) {
  const d = daysUntil(iso);
  if (d === 0) return "วันนี้";
  if (d === 1) return "พรุ่งนี้";
  return formatDate(iso);
}

/** Longer, sentence-style due label: "เลยกำหนด 2 วัน", "อีก 5 วัน" */
export function dueLabel(iso: string) {
  const d = daysUntil(iso);
  if (d < 0) return `เลยกำหนด ${-d} วัน`;
  if (d === 0) return "ส่งวันนี้";
  if (d === 1) return "ส่งพรุ่งนี้";
  return `อีก ${d} วัน`;
}

export type DueTone = "late" | "soon" | "ok" | "done";
export function dueTone(iso: string, done = false): DueTone {
  if (done) return "done";
  const d = daysUntil(iso);
  if (d < 0) return "late";
  if (d <= 1) return "soon";
  return "ok";
}

export function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "เมื่อสักครู่";
  if (mins < 60) return `${mins} นาทีที่แล้ว`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} ชั่วโมงที่แล้ว`;
  return `${Math.round(hrs / 24)} วันที่แล้ว`;
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return "สวัสดีตอนเช้า";
  if (h < 17) return "สวัสดีตอนบ่าย";
  return "สวัสดีตอนเย็น";
}

export function projectProgress(tasks: Task[]) {
  const done = tasks.filter((t) => t.status === "done").length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const status: DerivedProjectStatus = done === 0 ? (tasks.some((t) => t.status !== "todo") ? "in_progress" : "not_started") : done === tasks.length ? "done" : "in_progress";
  return { done, total: tasks.length, pct, status };
}

export const toDateInput = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
