import { createClient, type AuthError } from "@supabase/supabase-js";
import type { Profile } from "./types";

// Both values are public by design: they ship to every browser, and the grants and RLS in
// supabase/schema.sql decide what a user can reach. Never put a secret key (sb_secret_…) here.
export const supabase = createClient("https://adokzqimxbyjbmtcypxf.supabase.co", "sb_publishable_1XCv3ARKS2dDno5ZalJOnw_NwBqHbvz");

export async function loadProfile(userId: string): Promise<Profile> {
  const { data } = await supabase.from("profiles").select("id, username, email, color, title").eq("id", userId).single().throwOnError();
  return { ...data, title: data.title ?? undefined };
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
