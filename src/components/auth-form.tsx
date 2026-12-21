"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore, DEMO_USER_ID } from "@/lib/store";
import { fieldErrors, loginSchema, registerSchema } from "@/lib/validations";
import { Logo } from "./app-shell";
import { Button, Field, inputClass } from "./ui";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { db, dispatch } = useStore();
  const router = useRouter();
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const isLogin = mode === "login";

  const finish = (action: Parameters<typeof dispatch>[0]) => {
    setLoading(true);
    // Short delay so the loading state is visible, as it would be with a real network call.
    setTimeout(() => { dispatch(action); router.push("/dashboard"); }, 450);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = (isLogin ? loginSchema : registerSchema).safeParse(form);
    if (!r.success) return setErrors(fieldErrors(r.error));
    const existing = db.profiles.find((p) => p.email.toLowerCase() === form.email.toLowerCase());
    if (isLogin && !existing) return setErrors({ email: "ไม่พบบัญชีนี้ ตรวจสอบอีเมล หรือสมัครสมาชิกก่อน" });
    if (!isLogin && existing) return setErrors({ email: "อีเมลนี้มีบัญชีแล้ว ลองเข้าสู่ระบบแทน" });
    finish(isLogin ? { type: "login", userId: existing!.id } : { type: "register", username: form.username.trim(), email: form.email.trim() });
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [k]: e.target.value }); setErrors((x) => ({ ...x, [k]: "" })); };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-5 py-12">
      <div className="pointer-events-none absolute inset-0 hero-glow opacity-60" aria-hidden />
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-accent/20 blur-[120px]" aria-hidden />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md rounded-3xl border border-line bg-panel/90 p-8 shadow-2xl shadow-black/40 backdrop-blur">
        <Logo className="mb-8" />
        <h1 className="text-3xl font-bold">{isLogin ? "เข้าสู่ระบบ" : "สร้างบัญชี"}</h1>
        <p className="mb-7 mt-1.5 text-muted">{isLogin ? "กลับมาทำงานกับทีมของคุณต่อ" : "ใช้อีเมลที่เพื่อนร่วมทีมรู้จัก เพื่อให้เชิญคุณเข้าทีมได้"}</p>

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
          <Button type="submit" disabled={loading} className="mt-2">
            {loading ? <motion.span className="size-4 rounded-full border-2 border-base/30 border-t-[#0c1a12]" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.7, ease: "linear" }} /> : null}
            {loading ? "กำลังเข้าสู่ระบบ…" : isLogin ? "เข้าสู่ระบบ" : "สร้างบัญชี"}
          </Button>
        </form>

        {isLogin && (
          <>
            <div className="my-6 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />หรือ<span className="h-px flex-1 bg-line" /></div>
            <Button variant="ghost" className="w-full" disabled={loading} onClick={() => finish({ type: "login", userId: DEMO_USER_ID })}>ลองใช้งานด้วยบัญชีเดโม</Button>
          </>
        )}

        <p className="mt-7 text-center text-sm text-muted">
          {isLogin ? "ยังไม่มีบัญชี? " : "มีบัญชีแล้ว? "}
          <Link href={isLogin ? "/register" : "/login"} className="font-semibold text-brand-fg underline-offset-4 hover:underline">{isLogin ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}</Link>
        </p>
      </motion.div>
    </div>
  );
}
