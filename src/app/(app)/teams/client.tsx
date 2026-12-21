"use client";

import { motion } from "motion/react";
import { Plus, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useToast } from "@/components/providers";
import { AvatarStack, Button, EmptyState, Field, inputClass, Modal, PageHeader } from "@/components/ui";
import { useStore } from "@/lib/store";
import { ROLE_LABEL } from "@/lib/types";
import { fieldErrors, teamSchema } from "@/lib/validations";

export default function TeamsPage() {
  const { db, myTeamIds, roleIn, dispatch } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const teams = db.teams.filter((t) => myTeamIds.includes(t.id));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = teamSchema.safeParse(form);
    if (!r.success) return setErrors(fieldErrors(r.error));
    dispatch({ type: "createTeam", ...r.data });
    toast(`สร้างทีม "${r.data.name}" แล้ว`);
    setOpen(false);
    setForm({ name: "", description: "" });
    setErrors({});
  };

  return (
    <>
      <PageHeader title="ทีมของฉัน" sub="ทีมที่คุณเป็นสมาชิก กดเข้าไปเพื่อดูโปรเจกต์และจัดการสมาชิก"
        action={<Button onClick={() => setOpen(true)}><Plus className="size-4" />สร้างทีม</Button>} />

      {teams.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {teams.map((t, i) => {
            const members = db.team_members.filter((m) => m.team_id === t.id).map((m) => db.profiles.find((p) => p.id === m.user_id)!);
            const projects = db.projects.filter((p) => p.team_id === t.id).length;
            return (
              <motion.div key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Link href={`/teams/${t.id}`} className="group flex h-full flex-col rounded-2xl border border-line bg-panel p-6 transition hover:-translate-y-0.5 hover:border-violet/60">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="rounded-full bg-violet-soft px-2.5 py-1 text-xs font-medium text-violet">{ROLE_LABEL[roleIn(t.id)!]}</span>
                    <AvatarStack users={members} />
                  </div>
                  <h2 className="text-xl font-semibold group-hover:text-lime">{t.name}</h2>
                  <p className="mt-1 flex-1 text-sm text-muted">{t.description || "ไม่มีคำอธิบาย"}</p>
                  <p className="mt-5 text-sm text-muted">{projects} โปรเจกต์ · {members.length} สมาชิก</p>
                </Link>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={<Users className="size-6" />} title="ยังไม่มีทีม" text="สร้างทีมแรกสำหรับกลุ่มโปรเจกต์หรือชมรมของคุณ แล้วเชิญเพื่อนเข้ามาทำงานด้วยกัน"
          action={<Button onClick={() => setOpen(true)}><Plus className="size-4" />สร้างทีม</Button>} />
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="สร้างทีมใหม่">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="ชื่อทีม" error={errors.name}>
            {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.name} className={inputClass} placeholder="เช่น ทีมโปรเจกต์จบ CPE" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
          </Field>
          <Field label="คำอธิบาย (ไม่บังคับ)" error={errors.description}>
            {(id, d) => <textarea id={id} aria-describedby={d} rows={3} className={`${inputClass} py-2.5`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
          </Field>
          <Button type="submit" className="mt-2">สร้างทีม</Button>
        </form>
      </Modal>
    </>
  );
}
