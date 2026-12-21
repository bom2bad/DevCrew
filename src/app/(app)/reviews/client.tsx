"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, ClipboardCheck, Inbox, Paperclip, SendHorizontal } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback } from "react";
import { ReviewPill } from "@/components/submission";
import { TaskDrawer } from "@/components/task-drawer";
import { Avatar, EmptyState, PageHeader, Panel } from "@/components/ui";
import { latestSubmission, useStore } from "@/lib/store";
import type { Submission } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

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
    { id: "queue" as const, label: "รอฉันตรวจ", icon: Inbox, count: queue.length },
    { id: "mine" as const, label: "งานที่ฉันส่ง", icon: SendHorizontal, count: mine.length },
  ];
  const list = tab === "queue" ? queue : mine;

  return (
    <>
      <PageHeader title="ตรวจงาน" sub="งานที่สมาชิกส่งมาให้ตรวจ และสถานะงานที่คุณส่งไป" />
      <Panel>
        <div role="tablist" aria-label="รายการตรวจงาน" className="mb-4 grid grid-cols-2 rounded-xl border border-line bg-base p-1 sm:flex sm:w-fit">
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
          <EmptyState icon={<ClipboardCheck className="size-6" />} title="ไม่มีงานรอตรวจ"
            text="เมื่อสมาชิกในทีมที่คุณเป็นเจ้าของหรือแอดมินส่งงาน งานจะมาอยู่ที่นี่ (งานที่คุณส่งเองต้องให้คนอื่นตรวจ)" />
        ) : (
          <EmptyState icon={<SendHorizontal className="size-6" />} title="ยังไม่เคยส่งงาน" text="เปิดงานของคุณในกระดานแล้วกด “ส่งงานให้ตรวจ”" />
        )}
      </Panel>
      <TaskDrawer taskId={openTask} onClose={() => go(tab, null)} />
    </>
  );
}

export default function ReviewsPage() {
  return <Suspense><Reviews /></Suspense>;
}
