"use client";

import { motion } from "motion/react";
import { useStore } from "@/lib/store";
import { STATUS_LABEL, type ActivityLog, type TaskStatus } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";
import { Avatar } from "./ui";

function describe(a: ActivityLog) {
  switch (a.action) {
    case "created_team": return <>สร้างทีม “{a.target}”</>;
    case "joined_team": return <>เข้าร่วมทีม {a.target}</>;
    case "created_project": return <>สร้างโปรเจกต์ “{a.target}”</>;
    case "removed_member": return <>นำ {a.target} ออกจากทีม</>;
    case "deleted_project": return <>ลบโปรเจกต์ “{a.target}”</>;
    case "created_task": return <>เพิ่มงาน “{a.target}”</>;
    case "deleted_task": return <>ลบงาน “{a.target}”</>;
    case "commented": return <>แสดงความคิดเห็นใน “{a.target}”</>;
    case "submitted_work": return <>ส่งงาน “{a.target}” ให้รีวิว{a.meta && a.meta !== "1" && <> (ครั้งที่ {a.meta})</>}</>;
    case "approved_work": return <>อนุมัติงาน “{a.target}”</>;
    case "requested_revision": return <>ขอให้แก้ไขงาน “{a.target}”</>;
    case "moved_task":
      return a.meta === "done" ? <>ทำ “{a.target}” เสร็จ</> : <>ย้าย “{a.target}” ไป “{STATUS_LABEL[a.meta as TaskStatus]}”</>;
  }
}

export function ActivityFeed({ teamIds, limit = 6, showTeam = false }: { teamIds: string[]; limit?: number; showTeam?: boolean }) {
  const { db } = useStore();
  const items = db.activity_logs.filter((a) => teamIds.includes(a.team_id)).slice(0, limit);

  if (!items.length) return <p className="text-sm text-muted">ยังไม่มีความเคลื่อนไหว เริ่มสร้างงานแรกแล้วจะเห็นประวัติที่นี่</p>;

  return (
    <ol className="flex flex-col">
      {items.map((a, i) => {
        const actor = db.profiles.find((p) => p.id === a.actor_id);
        const team = db.teams.find((t) => t.id === a.team_id);
        return (
          <motion.li key={a.id} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 6) * 0.04 }}
            className={cn("flex gap-3.5 py-3.5", i > 0 && "border-t border-line")}>
            <Avatar user={actor} size={28} />
            <div className="min-w-0 text-[15px] leading-snug">
              <span className="font-medium">{actor?.username}</span> <span className="text-text/90">{describe(a)}</span>
              <div className="mt-0.5 text-xs text-muted">{showTeam && team ? `${team.name} · ` : ""}{timeAgo(a.created_at)}</div>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}
