"use client";

import { motion } from "motion/react";
import { useStore } from "@/lib/store";
import { STATUS_LABEL, type ActivityLog, type TaskStatus } from "@/lib/types";
import { timeAgo } from "@/lib/utils";
import { Avatar } from "./ui";

function describe(a: ActivityLog) {
  switch (a.action) {
    case "created_team": return <>สร้างทีม <b className="text-text">{a.target}</b></>;
    case "joined_team": return <>เข้าร่วมทีม <b className="text-text">{a.target}</b></>;
    case "created_project": return <>สร้างโปรเจกต์ <b className="text-text">{a.target}</b></>;
    case "created_task": return <>เพิ่มงาน <b className="text-text">{a.target}</b></>;
    case "deleted_task": return <>ลบงาน <b className="text-text">{a.target}</b></>;
    case "commented": return <>แสดงความคิดเห็นใน <b className="text-text">{a.target}</b></>;
    case "moved_task":
      return <>ย้าย <b className="text-text">{a.target}</b> ไป <span className="text-lime">{STATUS_LABEL[a.meta as TaskStatus]}</span></>;
  }
}

export function ActivityFeed({ teamIds, limit = 8 }: { teamIds: string[]; limit?: number }) {
  const { db } = useStore();
  const items = db.activity_logs.filter((a) => teamIds.includes(a.team_id)).slice(0, limit);

  if (!items.length) return <p className="text-sm text-muted">ยังไม่มีความเคลื่อนไหว เริ่มสร้างงานแรกแล้วจะเห็นประวัติที่นี่</p>;

  return (
    <ol className="relative flex flex-col gap-4 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-line">
      {items.map((a) => {
        const actor = db.profiles.find((p) => p.id === a.actor_id);
        const team = db.teams.find((t) => t.id === a.team_id);
        return (
          <motion.li key={a.id} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="relative flex gap-3">
            <Avatar user={actor} size={32} />
            <div className="min-w-0 text-sm leading-relaxed text-muted">
              <span className="font-semibold text-text">{actor?.username}</span> {describe(a)}
              <div className="text-xs text-muted/80">{team?.name} · {timeAgo(a.created_at)}</div>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}
