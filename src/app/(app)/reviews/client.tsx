"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, ClipboardCheck, Inbox, Paperclip, SendHorizontal } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback } from "react";
import { ReviewPill } from "@/components/submission";
import { TaskDrawer } from "@/components/task-drawer";
import { Avatar, EmptyState, PageHeader, Panel, PanelTitle } from "@/components/ui";
import { latestSubmission, useStore } from "@/lib/store";
import type { Submission } from "@/lib/types";
import { cn, daysUntil, timeAgo } from "@/lib/utils";

type Tab = "queue" | "mine";

function Row({ sub, onOpen }: { sub: Submission; onOpen: (taskId: string) => void }) {
  const { db } = useStore();
  const task = db.tasks.find((t) => t.id === sub.task_id);
  const project = task && db.projects.find((p) => p.id === task.project_id);
  const sender = db.profiles.find((p) => p.id === sub.submitter_id);
  if (!task) return null;
  const count = sub.files.length + sub.links.length;
  return (
    <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30, height: 0 }}>
      <button onClick={() => onOpen(task.id)} className="group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3.5 text-left transition hover:bg-panel-2">
        <Avatar user={sender} size={38} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold group-hover:text-brand-fg">{task.title}</span>
          <span className="block truncate text-xs text-muted">
            {sender?.username} · {project?.name} · ส่งครั้งที่ {sub.version} · {timeAgo(sub.created_at)}
          </span>
          <span className="mt-1 line-clamp-1 text-sm text-muted">{sub.note}</span>
          <span className="mt-1.5 block sm:hidden"><ReviewPill status={sub.status} /></span>
        </span>
        {count > 0 && <span className="hidden items-center gap-1 text-xs text-muted sm:flex"><Paperclip className="size-3.5" aria-hidden />{count}</span>}
        <span className="hidden sm:block"><ReviewPill status={sub.status} /></span>
        <ChevronRight className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5" aria-hidden />
      </button>
    </motion.li>
  );
}

const STEPS = [
  { title: "ส่งงาน", text: "สมาชิกแนบไฟล์หรือลิงก์ พร้อมอธิบายสิ่งที่ทำ" },
  { title: "กำลังรีวิว", text: "เปลี่ยนเองเมื่อหัวหน้าทีมเปิดดูงาน" },
  { title: "ขอให้แก้ไข", text: "ส่งกลับพร้อมความคิดเห็น แล้วสมาชิกส่งใหม่เป็นครั้งถัดไป" },
  { title: "อนุมัติ", text: "งานย้ายไป “เสร็จสิ้น” ได้ทางนี้ทางเดียว" },
];

/** Right column on wide screens: a summary of review activity in my teams and how the flow works. */
function ReviewSidebar() {
  const { db, myTeamIds, reviewQueue } = useStore();
  const teamOf = (taskId: string) => {
    const t = db.tasks.find((x) => x.id === taskId);
    return db.projects.find((p) => p.id === t?.project_id)?.team_id ?? "";
  };
  const subs = db.submissions.filter((s) => myTeamIds.includes(teamOf(s.task_id)) && latestSubmission(db, s.task_id)?.id === s.id);
  const stats = [
    { label: "รอคุณรีวิว", value: reviewQueue.length, tone: "text-warn-fg" },
    { label: "รอรีวิวทั้งหมดในทีม", value: subs.filter((s) => s.status === "submitted" || s.status === "in_review").length, tone: "text-accent-fg" },
    { label: "กำลังแก้ไข", value: subs.filter((s) => s.status === "revision_requested").length, tone: "text-danger-fg" },
    { label: "อนุมัติใน 7 วัน", value: subs.filter((s) => s.status === "approved" && s.reviewed_at && daysUntil(s.reviewed_at) >= -7).length, tone: "text-brand-fg" },
  ];
  return (
    <div className="flex flex-col gap-5">
      <Panel>
        <PanelTitle icon={<ClipboardCheck />}>สรุปการรีวิวงาน</PanelTitle>
        <dl className="grid grid-cols-2 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-line bg-base/40 px-3 py-2.5">
              <dd className={cn("text-2xl font-bold tabular-nums", s.value ? s.tone : "text-muted")}>{s.value}</dd>
              <dt className="text-xs text-muted">{s.label}</dt>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel>
        <PanelTitle icon={<Paperclip />}>ขั้นตอนการส่งงาน</PanelTitle>
        <ol className="flex flex-col">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative flex gap-3 pb-4 last:pb-0">
              {i < STEPS.length - 1 && <span className="absolute left-[13px] top-7 h-[calc(100%-24px)] w-px bg-line" aria-hidden />}
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold", i === STEPS.length - 1 ? "bg-brand text-[#0c1a12]" : "bg-panel-2 text-text")}>{i + 1}</span>
              <span>
                <span className="block text-sm font-semibold">{s.title}</span>
                <span className="text-sm text-muted">{s.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}

function Reviews() {
  const { db, me, reviewQueue } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const tab: Tab = params.get("tab") === "mine" ? "mine" : "queue";
  const openTask = params.get("task");

  const go = useCallback((t: Tab, task: string | null) => {
    const q = new URLSearchParams();
    if (t === "mine") q.set("tab", "mine");
    if (task) q.set("task", task);
    router.replace(q.size ? `/reviews?${q}` : "/reviews", { scroll: false });
  }, [router]);

  // My own work: the latest version of every task I submitted, newest first.
  const mine = db.submissions
    .filter((s) => s.submitter_id === me?.id && latestSubmission(db, s.task_id)?.id === s.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const queue = [...reviewQueue].sort((a, b) => a.created_at.localeCompare(b.created_at)); // oldest waiting first

  const tabs = [
    { id: "queue" as const, label: "รอฉันรีวิว", icon: Inbox, count: queue.length },
    { id: "mine" as const, label: "งานที่ฉันส่ง", icon: SendHorizontal, count: mine.length },
  ];
  const list = tab === "queue" ? queue : mine;

  return (
    <>
      <PageHeader title="รีวิวงาน" sub="งานที่สมาชิกส่งมาให้รีวิว และสถานะงานที่คุณส่งไป" />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Panel>
        <div role="tablist" aria-label="รายการรีวิวงาน" className="mb-4 grid grid-cols-2 rounded-xl border border-line bg-base p-1 sm:flex sm:w-fit">
          {tabs.map((t) => {
            const active = tab === t.id;
            const Icon = t.icon;
            return (
              <button key={t.id} role="tab" aria-selected={active} onClick={() => go(t.id, null)}
                className={cn("relative flex min-h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors sm:px-4", active ? "text-brand-fg" : "text-muted hover:text-text")}>
                {active && <motion.span layoutId="review-tab" transition={{ type: "spring", stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-lg border border-brand/30 bg-brand/12" />}
                <Icon className="relative hidden size-4 sm:block" aria-hidden />
                <span className="relative">{t.label}</span>
                <span className="relative rounded-full bg-panel-2 px-1.5 text-xs tabular-nums text-muted">{t.count}</span>
              </button>
            );
          })}
        </div>

        {list.length ? (
          <ul className="flex flex-col divide-y divide-line">
            <AnimatePresence initial={false}>
              {list.map((s) => <Row key={s.id} sub={s} onOpen={(id) => go(tab, id)} />)}
            </AnimatePresence>
          </ul>
        ) : tab === "queue" ? (
          <EmptyState icon={<ClipboardCheck className="size-6" />} title="ไม่มีงานรอรีวิว"
            text="เมื่อสมาชิกในทีมที่คุณเป็นเจ้าของหรือแอดมินส่งงาน งานจะมาอยู่ที่นี่ (งานที่คุณส่งเองต้องให้คนอื่นรีวิว ยกเว้นทีมที่ไม่มีเจ้าของหรือแอดมินคนอื่น)" />
        ) : (
          <EmptyState icon={<SendHorizontal className="size-6" />} title="ยังไม่เคยส่งงาน" text="เปิดงานของคุณในกระดานแล้วกด “ส่งงานให้รีวิว”" />
        )}
      </Panel>
      <ReviewSidebar />
      </div>
      <TaskDrawer taskId={openTask} onClose={() => go(tab, null)} />
    </>
  );
}

export default function ReviewsPage() {
  return <Suspense><Reviews /></Suspense>;
}
