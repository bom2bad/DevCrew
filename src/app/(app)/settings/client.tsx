"use client";

import { LogOut, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useSignOut } from "@/components/app-shell";
import { useToast } from "@/components/providers";
import { Avatar, Button, Field, inputClass, PageHeader } from "@/components/ui";
import { isOnServer, useStore } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { POSITION_SUGGESTIONS } from "@/lib/types";
import { registerSchema } from "@/lib/validations";

const COLORS = ["#86efac", "#c4b5fd", "#fdba74", "#7dd3fc", "#f9a8d4"];

export default function SettingsPage() {
  const { me, dispatch, refresh } = useStore();
  const toast = useToast();
  const signOut = useSignOut();
  const [username, setUsername] = useState(me?.username ?? "");
  const [title, setTitle] = useState(me?.title ?? "");
  const [color, setColor] = useState(me?.color ?? COLORS[0]);
  const [error, setError] = useState("");

  if (!me) return null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = registerSchema.shape.username.safeParse(username);
    if (!r.success) return setError(r.error.issues[0].message);
    const position = title.trim().slice(0, 40);
    if (isOnServer(me.id)) {
      const { error } = await supabase.from("profiles").update({ username: r.data, title: position || null, color }).eq("id", me.id);
      if (error) return setError("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
    dispatch({ type: "updateProfile", username: r.data, title: position, color });
    setError("");
    toast("บันทึกโปรไฟล์แล้ว");
  };

  return (
    <>
      <PageHeader title="ตั้งค่าบัญชี" sub="ข้อมูลที่สมาชิกในทีมจะเห็น"
        // Wide screens already have this button in the sidebar.
        action={<Button variant="danger" className="lg:hidden" onClick={signOut}><LogOut className="size-4" />ออกจากระบบ</Button>} />
      <div className="grid max-w-3xl gap-6">
        <form onSubmit={save} noValidate className="rounded-2xl border border-line bg-panel p-6">
          <div className="mb-6 flex items-center gap-4">
            <Avatar user={{ ...me, username: username || "?", color }} size={64} />
            <div>
              <p className="font-semibold">สีโปรไฟล์</p>
              <div className="mt-2 flex gap-2" role="radiogroup" aria-label="สีโปรไฟล์">
                {COLORS.map((c) => (
                  <button type="button" key={c} role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)}
                    style={{ background: c }} className={cn("size-8 cursor-pointer rounded-full transition", color === c ? "ring-2 ring-text ring-offset-2 ring-offset-panel" : "opacity-70 hover:opacity-100")} />
                ))}
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ชื่อที่แสดง" error={error}>
              {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!error} className={inputClass} value={username} onChange={(e) => setUsername(e.target.value)} />}
            </Field>
            <Field label="ตำแหน่ง (Role)" hint="แสดงใต้ชื่อของคุณในทีม เช่น Developer หรือ Designer">
              {(id, d) => (
                <>
                  <input id={id} aria-describedby={d} list="position-list" maxLength={40} className={inputClass} placeholder="เลือกหรือพิมพ์ตำแหน่ง" value={title} onChange={(e) => setTitle(e.target.value)} />
                  <datalist id="position-list">{POSITION_SUGGESTIONS.map((p) => <option key={p} value={p} />)}</datalist>
                </>
              )}
            </Field>
            <Field label="อีเมล" hint="ใช้สำหรับเข้าสู่ระบบและรับคำเชิญเข้าทีม">
              {(id, d) => <input id={id} aria-describedby={d} className={cn(inputClass, "opacity-70")} value={me.email} readOnly />}
            </Field>
          </div>
          <Button type="submit" className="mt-6">บันทึกการเปลี่ยนแปลง</Button>
        </form>

        <section className="rounded-2xl border border-line bg-panel p-6">
          <h2 className="font-semibold">ข้อมูลเดโม</h2>
          <p className="mt-1 text-sm text-muted">{isOnServer(me.id) ? "บัญชีและทีมของคุณอยู่บนเซิร์ฟเวอร์แล้ว แต่โปรเจกต์ งาน และแชทยังเก็บไว้ในเบราว์เซอร์นี้ ล้างแล้วโปรเจกต์และงานที่สร้างไว้จะหายไป" : "เวอร์ชันนี้เก็บข้อมูลไว้ในเบราว์เซอร์ (localStorage) ล้างแล้วจะกลับไปเป็นข้อมูลตัวอย่างและเข้าสู่ระบบเป็น \"Bom\""}</p>
          <Button variant="ghost" className="mt-4" onClick={() => { if (confirm("ล้างข้อมูลทั้งหมดและกลับไปเป็นข้อมูลตัวอย่าง?")) { dispatch({ type: "reset" }); refresh(); toast("รีเซ็ตข้อมูลเดโมแล้ว"); } }}>
            <RotateCcw className="size-4" />รีเซ็ตข้อมูลเดโม
          </Button>
        </section>
      </div>
    </>
  );
}
