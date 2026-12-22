"use client";

import { ChevronRight, ClipboardCheck, Crown, SendHorizontal, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { latestSubmission, useStore } from "@/lib/store";
import type { Task } from "@/lib/types";
import { cn, dueShort, timeAgo } from "@/lib/utils";
import { ReviewPill } from "./submission";
import { Avatar } from "./ui";

/*
  "สิ่งที่ต้องทำของฉัน" — one dashboard panel that changes with the user's role.
  Roles are per team (you can lead one team and be a member of another), so a leader
  sees both cards: what to review / assign in the teams they run, and their own work.
*/

function Mini({ label, value, tone, href }: { label: string; value: number; tone: string; href: string }) {
  return (
    <Link href={href} className="group rounded-xl border border-line bg-base/40 px-3 py-2.5 transition hover:border-accent/50">
      <p className={cn("text-2xl font-bold tabular-nums", value ? tone : "text-muted")}>{value}</p>
      <p className="text-xs text-muted group-hover:text-text">{label}</p>
    </Link>
  );
}

function Row({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <li>
      <button onClick={onClick} className="group flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-panel-2">
        {children}
        <ChevronRight className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5" aria-hidden />
      </button>
    </li>
  );
}

export function RoleFocus({ onOpen }: { onOpen: (taskId: string) => void }) {
  const { db, me, myTeamIds, roleIn, reviewQueue } = useStore();
  if (!me) return null;

  const managed = myTeamIds.filter((id) => ["owner", "admin"].includes(roleIn(id) ?? ""));
  const projectTeam = (t: Task) => db.projects.find((p) => p.id === t.project_id)?.team_id ?? "";
  const myTeamTasks = db.tasks.filter((t) => myTeamIds.includes(projectTeam(t)));

  // Leader view
  const unassigned = myTeamTasks.filter((t) => managed.includes(projectTeam(t)) && !t.assignee_id && t.status !== "done");
  const memberCount = new Set(db.team_members.filter((m) => managed.includes(m.team_id)).map((m) => m.user_id)).size;
  const queue = [...reviewQueue].sort((a, b) => a.created_at.localeCompare(b.created_at));

  // Member view
  const mine = myTeamTasks.filter((t) => t.assignee_id === me.id);
  const working = mine.filter((t) => t.status === "todo" || t.status === "doing");
  const waiting = mine.filter((t) => t.status === "review");
  const toFix = working.filter((t) => latestSubmission(db, t.id)?.status === "revision_requested");
  const memberList = [...toFix, ...waiting].slice(0, 3);
  const nextUp = [...working].sort((a, b) => a.due_date.localeCompare(b.due_date))[0];

  const leader = managed.length > 0;

  return (
    <section aria-labelledby="focus-h">
      <h2 id="focus-h" className="sr-only">สิ่งที่ต้องทำของฉัน</h2>
      <div className={cn("grid grid-cols-1 gap-5", leader && "lg:grid-cols-2")}>
        {leader && (
          <div className="rounded-2xl border border-warn/25 bg-panel p-5">
            <div className="mb-4 flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warn/15 text-warn-fg"><Crown className="size-5" aria-hidden /></span>
              <div className="min-w-0">
                <p className="font-semibold">ในฐานะหัวหน้าทีม</p>
                <p className="truncate text-sm text-muted">{managed.map((id) => db.teams.find((t) => t.id === id)?.name).join(", ")}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Mini label="รอคุณรีวิว" value={queue.length} tone="text-warn-fg" href="/reviews" />
              <Mini label="ยังไม่มีผู้รับผิดชอบ" value={unassigned.length} tone="text-accent-fg" href="/board" />
              <Mini label="สมาชิกในทีม" value={memberCount} tone="text-text" href={`/teams/${managed[0]}`} />
            </div>
            <p className="mb-1.5 mt-4 text-sm font-medium">งานที่ต้องรีวิว</p>
            {queue.length ? (
              <ul className="-mx-2">
                {queue.slice(0, 3).map((s) => {
                  const t = db.tasks.find((x) => x.id === s.task_id);
                  const who = db.profiles.find((p) => p.id === s.submitter_id);
                  return (
                    <Row key={s.id} onClick={() => onOpen(s.task_id)}>
                      <Avatar user={who} size={30} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{t?.title}</span>
                        <span className="text-xs text-muted">{who?.username} ส่งครั้งที่ {s.version} · {timeAgo(s.created_at)}</span>
                      </span>
                      <ReviewPill status={s.status} />
                    </Row>
                  );
                })}
              </ul>
            ) : <p className="text-sm text-muted">ไม่มีงานรอรีวิว ทุกงานที่ส่งมารีวิวครบแล้ว</p>}
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4 text-sm">
              <Link href="/reviews" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-panel-2 px-3 font-medium hover:text-brand-fg"><ClipboardCheck className="size-4" aria-hidden />รีวิวงาน</Link>
              <Link href="/board" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-panel-2 px-3 font-medium hover:text-brand-fg"><UserPlus className="size-4" aria-hidden />มอบหมายงาน</Link>
              <Link href={`/teams/${managed[0]}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-panel-2 px-3 font-medium hover:text-brand-fg"><Users className="size-4" aria-hidden />จัดการสมาชิก</Link>
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-brand/20 bg-panel p-5">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/12 text-brand-fg"><SendHorizontal className="size-5" aria-hidden /></span>
            <div>
              <p className="font-semibold">ในฐานะสมาชิก</p>
              <p className="text-sm text-muted">งานที่ได้รับมอบหมายและผลการรีวิว</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Mini label="งานที่ต้องทำ" value={working.length} tone="text-brand-fg" href="/board" />
            <Mini label="ส่งแล้ว รอรีวิว" value={waiting.length} tone="text-accent-fg" href="/reviews?tab=mine" />
            <Mini label="ต้องแก้ไข" value={toFix.length} tone="text-danger-fg" href="/reviews?tab=mine" />
          </div>
          <p className="mb-1.5 mt-4 text-sm font-medium">ผลการรีวิวล่าสุด</p>
          {memberList.length ? (
            <ul className="-mx-2">
              {memberList.map((t) => {
                const s = latestSubmission(db, t.id)!;
                const fix = t.status !== "review";
                return (
                  <Row key={t.id} onClick={() => onOpen(t.id)}>
                    <span className={cn("size-2 shrink-0 rounded-full", fix ? "bg-danger" : "bg-accent")} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{t.title}</span>
                      <span className="block truncate text-xs text-muted">{fix ? `“${s.feedback}”` : `ส่งครั้งที่ ${s.version} · ${timeAgo(s.created_at)}`}</span>
                    </span>
                    {fix ? <span className="rounded-md bg-danger/14 px-1.5 py-0.5 text-[11px] font-semibold text-danger-fg">ต้องแก้ไข</span> : <ReviewPill status={s.status} />}
                  </Row>
                );
              })}
            </ul>
          ) : nextUp ? (
            <p className="text-sm text-muted">ยังไม่มีงานที่ส่งรีวิว งานถัดไปของคุณคือ “{nextUp.title}” ({dueShort(nextUp.due_date)})</p>
          ) : <p className="text-sm text-muted">ไม่มีงานค้าง</p>}
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4 text-sm">
            <Link href="/reviews?tab=mine" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-panel-2 px-3 font-medium hover:text-brand-fg"><SendHorizontal className="size-4" aria-hidden />งานที่ฉันส่ง</Link>
            <Link href="/projects" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-panel-2 px-3 font-medium hover:text-brand-fg"><Users className="size-4" aria-hidden />ดูทีมของฉัน</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
