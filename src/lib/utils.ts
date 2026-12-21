export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Whole days from today until the given date (negative = overdue). */
export function daysUntil(iso: string) {
  return Math.round((startOfDay(new Date(iso)) - startOfDay(new Date())) / 86_400_000);
}

export function dueLabel(iso: string) {
  const d = daysUntil(iso);
  if (d < 0) return `เลยกำหนด ${-d} วัน`;
  if (d === 0) return "ส่งวันนี้";
  if (d === 1) return "ส่งพรุ่งนี้";
  return `อีก ${d} วัน`;
}

export function dueTone(iso: string, done = false): "late" | "soon" | "ok" | "done" {
  if (done) return "done";
  const d = daysUntil(iso);
  if (d < 0) return "late";
  if (d <= 2) return "soon";
  return "ok";
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "short" });
}

export function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "เมื่อสักครู่";
  if (mins < 60) return `${mins} นาทีที่แล้ว`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} ชั่วโมงที่แล้ว`;
  return `${Math.round(hrs / 24)} วันที่แล้ว`;
}

export const toDateInput = (iso: string) => iso.slice(0, 10);
