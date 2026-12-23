import { createClient, type AuthError } from "@supabase/supabase-js";
import type { DB, Profile, Project, Submission, Task } from "./types";

// Both values are public by design: they ship to every browser, and the grants and RLS in
// supabase/schema.sql decide what a user can reach. Never put a secret key (sb_secret_…) here.
export const supabase = createClient("https://adokzqimxbyjbmtcypxf.supabase.co", "sb_publishable_1XCv3ARKS2dDno5ZalJOnw_NwBqHbvz");

/** A date without a time, read as noon here so it stays the same day in every time zone. */
const noon = (date: string) => new Date(date + "T12:00:00").toISOString();

/**
 * Everything this user may see: their own profile, their teams, the work and group chats in them, and their private messages. RLS picks the rows.
 * shortcut: Supabase returns at most 1,000 rows per table, so newest come first; load per project when a user has more.
 */
export async function loadAccount(userId: string): Promise<DB> {
  const [profiles, teams, members, projects, tasks, comments, submissions, logs, messages, projectMessages, reads] = await Promise.all([
    supabase.from("profiles").select("id, username, email, color, title, avatar_url").throwOnError(),
    supabase.from("teams").select("id, name, description, owner_id, created_at").order("created_at").throwOnError(),
    supabase.from("team_members").select("id, team_id, user_id, role").order("role").throwOnError(),
    supabase.from("projects").select("id, team_id, name, description, status, deadline").order("created_at").throwOnError(),
    supabase.from("tasks").select("id, project_id, assignee_id, title, description, status, priority, due_date, created_at, completed_at").order("created_at", { ascending: false }).throwOnError(),
    supabase.from("comments").select("id, task_id, user_id, content, created_at").order("created_at", { ascending: false }).throwOnError(),
    supabase.from("submissions").select("id, task_id, submitter_id, version, note, links, status, created_at, reviewer_id, reviewed_at, feedback, submission_files(id, path, name, size, mime)").order("created_at", { ascending: false }).throwOnError(),
    supabase.from("activity_logs").select("id, team_id, actor_id, action, target, meta, created_at").order("created_at", { ascending: false }).limit(200).throwOnError(),
    supabase.from("direct_messages").select("id, sender_id, recipient_id, body, created_at, read_at").order("created_at", { ascending: false }).throwOnError(),
    supabase.from("project_messages").select("id, project_id, sender_id, body, created_at").order("created_at", { ascending: false }).throwOnError(),
    supabase.from("project_reads").select("project_id, user_id, read_at").throwOnError(),
  ]);
  if (!profiles.data.some((p) => p.id === userId)) throw new Error("profile not found");
  // The queries run side by side; skip a teammate who joined in between, the next load brings both rows.
  const known = new Set(profiles.data.map((p) => p.id));
  return {
    profiles: profiles.data.map((p): Profile => ({
      ...p,
      title: p.title ?? undefined,
      // Teammates can call the API directly: a link to another site here would let them track who opens the page.
      avatar_url: /^data:image\/jpeg;base64,[\w+/=]+$/.test(p.avatar_url ?? "") ? p.avatar_url : undefined,
    })),
    teams: teams.data,
    team_members: members.data.filter((m) => known.has(m.user_id)),
    projects: projects.data.map((p): Project => ({ ...p, deadline: noon(p.deadline) })),
    tasks: tasks.data.reverse().map((t): Task => ({ ...t, due_date: noon(t.due_date) })),
    comments: comments.data.reverse(),
    submissions: submissions.data.map(({ submission_files, ...s }): Submission => ({
      ...s,
      links: s.links.filter((l: string) => /^https?:\/\//i.test(l)), // teammates can call the API directly: never show a javascript: link
      files: submission_files.map(({ mime, ...f }) => ({ ...f, type: mime, stored: true })),
    })),
    activity_logs: logs.data,
    // Someone who shares no team with me any more has no profile here, and that chat is closed.
    messages: messages.data.reverse().filter((m) => known.has(m.sender_id) && known.has(m.recipient_id)),
    project_messages: projectMessages.data.reverse(),
    project_reads: reads.data,
  };
}

/** Why creating, joining or inviting to a team failed (messages come from the functions in schema.sql). */
export function teamError(error: unknown): string {
  const { code, message = "" } = error as { code?: string; message?: string };
  if (code === "23505") return "อยู่ในทีมนี้แล้ว";
  if (message.includes("invalid code")) return "ไม่พบทีมที่ใช้โค้ดนี้ ตรวจตัวอักษร หรือขอโค้ดใหม่จากหัวหน้าทีม";
  if (message.includes("no account uses this email")) return "ไม่พบผู้ใช้ที่ใช้อีเมลนี้ ลองส่งโค้ดเชิญให้เพื่อนแทน";
  if (message.includes("only owners and admins")) return "เฉพาะเจ้าของทีมหรือแอดมินที่เชิญสมาชิกได้";
  return "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ ลองใหม่อีกครั้ง";
}

/** Which form field a sign-in or sign-up error belongs to, and what to tell the user. */
export function authErrors(error: AuthError): Record<string, string> {
  switch (error.code) {
    case "invalid_credentials": return { password: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" };
    case "email_not_confirmed": return { email: "ยังไม่ได้ยืนยันอีเมล เปิดลิงก์ในอีเมลที่เราส่งให้ก่อน" };
    case "email_exists":
    case "user_already_exists": return { email: "อีเมลนี้มีบัญชีแล้ว ลองเข้าสู่ระบบแทน" };
    case "email_address_not_authorized": return { email: "ระบบยังส่งอีเมลไปที่อยู่นี้ไม่ได้ ลองใหม่ภายหลัง" };
    case "email_address_invalid": return { email: "ใช้อีเมลนี้สมัครไม่ได้ ลองใช้อีเมลอื่น" };
    case "weak_password": return { password: "รหัสผ่านเดาง่ายเกินไป ลองตั้งให้ยาวขึ้น" };
    case "same_password": return { password: "ใช้รหัสผ่านที่ไม่ซ้ำกับรหัสเดิม" };
    case "over_email_send_rate_limit":
    case "over_request_rate_limit": return { form: "มีการขอบ่อยเกินไป รอสักครู่แล้วลองใหม่" };
    default: return { form: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
}
