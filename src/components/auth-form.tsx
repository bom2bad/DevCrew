"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore, DEMO_USER_ID } from "@/lib/store";
import { authErrors, loadAccount, supabase } from "@/lib/supabase";
import { fieldErrors, loginSchema, registerSchema } from "@/lib/validations";
import { Logo } from "./app-shell";
import { Button, Field, inputClass } from "./ui";

/** The centred card that every sign-in page uses. */
export function AuthCard({ title, sub, children }: { title: string; sub: string; children?: React.ReactNode }) {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-5 py-12">
      <div className="pointer-events-none absolute inset-0 hero-glow opacity-60" aria-hidden />
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-accent/20 blur-[120px]" aria-hidden />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md rounded-3xl border border-line bg-panel/90 p-8 shadow-2xl shadow-black/40 backdrop-blur">
        <Logo className="mb-8" />
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="mb-7 mt-1.5 text-muted">{sub}</p>
        {children}
      </motion.div>
    </div>
  );
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { me, dispatch } = useStore();
  const router = useRouter();
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const isLogin = mode === "login";

  // Runs after either form, the demo button, or the link in the confirmation email.
  useEffect(() => {
    if (me) router.replace("/dashboard");
  }, [me, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = (isLogin ? loginSchema : registerSchema).safeParse(form);
    if (!r.success) return setErrors(fieldErrors(r.error));
    const { email, password } = r.data;
    setErrors({});
    setLoading(true);
    const { data, error } = isLogin
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { username: form.username.trim() }, emailRedirectTo: `${location.origin}/login` } });
    if (error) setErrors(authErrors(error));
    // No session yet: the address must be confirmed first. Supabase answers the same way when the
    // address already has an account, so nobody can use this form to find out who is registered.
    else if (!data.session) setSentTo(email);
    else {
      try {
        const userId = data.session.user.id;
        dispatch({ type: "signIn", userId, account: await loadAccount(userId) });
        setForm({ username: "", email: "", password: "" }); // Next keeps this page's state after leaving it
      } catch {
        setErrors({ form: "โหลดข้อมูลบัญชีไม่สำเร็จ ลองใหม่อีกครั้ง" });
      }
    }
    setLoading(false);
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [k]: e.target.value }); setErrors((x) => ({ ...x, [k]: "" })); };

  return (
    <AuthCard title={sentTo ? "เช็กอีเมลของคุณ" : isLogin ? "เข้าสู่ระบบ" : "สร้างบัญชี"}
      sub={sentTo ? "เหลืออีกขั้นเดียว" : isLogin ? "กลับมาทำงานกับทีมของคุณต่อ" : "ใช้อีเมลที่เพื่อนร่วมทีมรู้จัก เพื่อให้เชิญคุณเข้าทีมได้"}>
        {sentTo ? (
          <p role="status" className="leading-relaxed">เปิดลิงก์ยืนยันที่ส่งไปที่ <strong className="break-all">{sentTo}</strong> เพื่อเริ่มใช้งาน ถ้าไม่เจอ ลองดูในโฟลเดอร์สแปม ถ้าเคยสมัครด้วยอีเมลนี้แล้ว ให้เข้าสู่ระบบแทน{" "}
            <button type="button" onClick={() => setSentTo("")} className="cursor-pointer font-semibold text-brand-fg underline-offset-4 hover:underline">แก้อีเมล</button>
          </p>
        ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {!isLogin && (
            <Field label="ชื่อที่แสดง" error={errors.username}>
              {(id, d) => <input id={id} autoComplete="nickname" aria-describedby={d} aria-invalid={!!errors.username} className={inputClass} value={form.username} onChange={set("username")} />}
            </Field>
          )}
          <Field label="อีเมล" error={errors.email}>
            {(id, d) => <input id={id} type="email" autoComplete="email" aria-describedby={d} aria-invalid={!!errors.email} className={inputClass} placeholder="you@example.com" value={form.email} onChange={set("email")} />}
          </Field>
          <Field label="รหัสผ่าน" error={errors.password} hint={isLogin ? undefined : "อย่างน้อย 6 ตัวอักษร"}>
            {(id, d) => <input id={id} type="password" autoComplete={isLogin ? "current-password" : "new-password"} aria-describedby={d} aria-invalid={!!errors.password} className={inputClass} value={form.password} onChange={set("password")} />}
          </Field>
          {isLogin && <Link href="/reset-password" className="self-end text-sm font-semibold text-brand-fg underline-offset-4 hover:underline">ลืมรหัสผ่าน?</Link>}
          {errors.form && <p role="alert" className="text-sm text-danger-fg">{errors.form}</p>}
          <Button type="submit" disabled={loading} className="mt-2">
            {loading ? <motion.span className="size-4 rounded-full border-2 border-base/30 border-t-[#0c1a12]" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.7, ease: "linear" }} /> : null}
            {loading ? (isLogin ? "กำลังเข้าสู่ระบบ…" : "กำลังสร้างบัญชี…") : isLogin ? "เข้าสู่ระบบ" : "สร้างบัญชี"}
          </Button>
        </form>
        )}

        {isLogin && (
          <>
            <div className="my-6 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />หรือ<span className="h-px flex-1 bg-line" /></div>
            <Button variant="ghost" className="w-full" disabled={loading} onClick={() => dispatch({ type: "login", userId: DEMO_USER_ID })}>ลองใช้งานด้วยบัญชีเดโม</Button>
          </>
        )}

        <p className="mt-7 text-center text-sm text-muted">
          {isLogin ? "ยังไม่มีบัญชี? " : "มีบัญชีแล้ว? "}
          <Link href={isLogin ? "/register" : "/login"} className="font-semibold text-brand-fg underline-offset-4 hover:underline">{isLogin ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}</Link>
        </p>
    </AuthCard>
  );
}
