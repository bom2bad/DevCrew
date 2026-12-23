"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authErrors, supabase } from "@/lib/supabase";
import { fieldErrors, loginSchema } from "@/lib/validations";
import { AuthCard } from "./auth-form";
import { useToast } from "./providers";
import { Button, Field, inputClass } from "./ui";

/** Asks for the email first. The link in that email opens this page again, signed in, to choose the new password. */
export function ResetForm() {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<"checking" | "email" | "sent" | "password">("checking");
  const [value, setValue] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // An old or used link comes back with the reason in the URL instead of a session.
    const badLink = location.hash.includes("error");
    // getSession waits until supabase-js has read the link.
    supabase.auth.getSession().then(({ data }) => {
      setStep(data.session && !badLink ? "password" : "email");
      if (badLink) setErrors({ form: "ลิงก์หมดอายุหรือถูกใช้ไปแล้ว ขอลิงก์ใหม่ได้ด้านล่าง" });
    });
  }, []);

  const field = step === "password" ? "password" : "email";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = loginSchema.pick(field === "password" ? { password: true } : { email: true }).safeParse({ [field]: value });
    if (!r.success) return setErrors(fieldErrors(r.error));
    setErrors({});
    setLoading(true);
    const { error } = field === "password"
      ? await supabase.auth.updateUser({ password: value })
      : await supabase.auth.resetPasswordForEmail(value.trim(), { redirectTo: `${location.origin}/reset-password` });
    setLoading(false);
    if (error) return setErrors(authErrors(error));
    if (field === "email") return setStep("sent");
    supabase.auth.signOut({ scope: "others" }); // whoever knew the old password is signed out everywhere else
    setValue("");
    toast("เปลี่ยนรหัสผ่านแล้ว");
    router.replace("/dashboard");
  };

  if (step === "checking") return <AuthCard title="ตั้งรหัสผ่านใหม่" sub="กำลังตรวจสอบลิงก์…" />;

  return (
    <AuthCard title={step === "sent" ? "เช็กอีเมลของคุณ" : step === "email" ? "ลืมรหัสผ่าน" : "ตั้งรหัสผ่านใหม่"}
      sub={step === "sent" ? "เหลืออีกขั้นเดียว" : step === "email" ? "ใส่อีเมลที่ใช้สมัคร แล้วเราจะส่งลิงก์ตั้งรหัสใหม่ให้" : "ใช้รหัสนี้เข้าสู่ระบบครั้งต่อไป"}>
      {step === "sent" ? (
        // Same answer whether or not the address has an account, so nobody can use this form to find out who is registered.
        <p role="status" className="leading-relaxed">ถ้า <strong className="break-all">{value.trim()}</strong> มีบัญชีอยู่ จะได้รับลิงก์ตั้งรหัสผ่านใหม่ ถ้าไม่เจอ ลองดูในโฟลเดอร์สแปม{" "}
          <button type="button" onClick={() => setStep("email")} className="cursor-pointer font-semibold text-brand-fg underline-offset-4 hover:underline">แก้อีเมล</button>
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {errors.form && <p role="alert" className="text-sm text-danger-fg">{errors.form}</p>}
          <Field label={field === "password" ? "รหัสผ่านใหม่" : "อีเมล"} error={errors[field]} hint={field === "password" ? "อย่างน้อย 6 ตัวอักษร" : undefined}>
            {(id, d) => <input id={id} type={field} autoComplete={field === "password" ? "new-password" : "email"} aria-describedby={d} aria-invalid={!!errors[field]} className={inputClass}
              value={value} onChange={(e) => { setValue(e.target.value); setErrors({}); }} />}
          </Field>
          <Button type="submit" disabled={loading} className="mt-2">{loading ? "กำลังดำเนินการ…" : field === "password" ? "บันทึกรหัสผ่านใหม่" : "ส่งลิงก์"}</Button>
        </form>
      )}
      {step !== "password" && <p className="mt-7 text-center text-sm"><Link href="/login" className="font-semibold text-brand-fg underline-offset-4 hover:underline">กลับไปเข้าสู่ระบบ</Link></p>}
    </AuthCard>
  );
}
