import { createClient, type AuthError } from "@supabase/supabase-js";
import type { DB, Profile } from "./types";

// Both values are public by design: they ship to every browser, and the grants and RLS in
// supabase/schema.sql decide what a user can reach. Never put a secret key (sb_secret_…) here.
export const supabase = createClient("https://adokzqimxbyjbmtcypxf.supabase.co", "sb_publishable_1XCv3ARKS2dDno5ZalJOnw_NwBqHbvz");

export type Account = Pick<DB, "profiles" | "teams" | "team_members">;

/** What this user may see: their own profile, their teams and teammates. RLS picks the rows. */
export async function loadAccount(userId: string): Promise<Account> {
  const [profiles, teams, members] = await Promise.all([
    supabase.from("profiles").select("id, username, email, color, title").throwOnError(),
    supabase.from("teams").select("id, name, description, owner_id, created_at").order("created_at").throwOnError(),
    supabase.from("team_members").select("id, team_id, user_id, role").order("role").throwOnError(),
  ]);
  if (!profiles.data.some((p) => p.id === userId)) throw new Error("profile not found");
  // The queries run side by side; skip a teammate who joined in between, the next load brings both rows.
  const known = new Set(profiles.data.map((p) => p.id));
  return {
    profiles: profiles.data.map((p): Profile => ({ ...p, title: p.title ?? undefined })),
    teams: teams.data,
    team_members: members.data.filter((m) => known.has(m.user_id)),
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
    case "email_address_invalid": return { email: "ใช้อีเมลนี้สมัครไม่ได้ ลองใช้อีเมลอื่น" };
    case "weak_password": return { password: "รหัสผ่านเดาง่ายเกินไป ลองตั้งให้ยาวขึ้น" };
    case "over_email_send_rate_limit":
    case "over_request_rate_limit": return { form: "มีการขอบ่อยเกินไป รอสักครู่แล้วลองใหม่" };
    default: return { form: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
}
