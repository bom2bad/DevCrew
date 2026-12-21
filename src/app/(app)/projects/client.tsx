"use client";

import { motion } from "motion/react";
import { ChevronRight, Folder, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useToast } from "@/components/providers";
import { AvatarStack, Button, EmptyState, Field, inputClass, Modal, PageHeader, Panel, PanelTitle } from "@/components/ui";
import { ProjectCard } from "@/components/widgets";
import { useStore } from "@/lib/store";
import { ROLE_LABEL } from "@/lib/types";
import { fieldErrors, teamSchema } from "@/lib/validations";

export default function ProjectsPage() {
  const { db, myTeamIds, roleIn, dispatch } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const teams = db.teams.filter((t) => myTeamIds.includes(t.id));
  const projects = db.projects.filter((p) => myTeamIds.includes(p.team_id));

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
      <PageHeader title="โปรเจกต์" sub="โปรเจกต์และทีมทั้งหมดที่คุณเป็นสมาชิก"
        action={<Button onClick={() => setOpen(true)}><Plus className="size-4" />สร้างทีม</Button>} />

      <div className="flex flex-col gap-5">
        <Panel>
          <PanelTitle icon={<Folder />} right={`${projects.length} โปรเจกต์`}>โปรเจกต์ของฉัน</PanelTitle>
          {projects.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {projects.map((p, i) => (
                <motion.div key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="flex">
                  <div className="flex w-full [&>a]:w-full"><ProjectCard project={p} /></div>
                </motion.div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Folder className="size-6" />} title="ยังไม่มีโปรเจกต์" text="เข้าไปในทีมแล้วกด “โปรเจกต์ใหม่” เพื่อเริ่มโปรเจกต์แรก" />
          )}
        </Panel>

        <Panel>
          <PanelTitle icon={<Users />} right={`${teams.length} ทีม`}>ทีมของฉัน</PanelTitle>
          {teams.length ? (
            <ul className="flex flex-col">
              {teams.map((t, i) => {
                const members = db.team_members.filter((m) => m.team_id === t.id).map((m) => db.profiles.find((p) => p.id === m.user_id)!);
                const count = db.projects.filter((p) => p.team_id === t.id).length;
                return (
                  <li key={t.id} className={i > 0 ? "border-t border-line" : ""}>
                    <Link href={`/teams/${t.id}`} className="group flex items-center gap-4 rounded-xl px-2 py-3.5 transition hover:bg-panel-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold group-hover:text-brand-fg">{t.name}</p>
                        <p className="truncate text-sm text-muted">{t.description || "ไม่มีคำอธิบาย"} · {count} โปรเจกต์</p>
                      </div>
                      <span className="hidden rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-medium text-accent-fg sm:inline">{ROLE_LABEL[roleIn(t.id)!]}</span>
                      <AvatarStack users={members} />
                      <ChevronRight className="size-4 text-muted transition group-hover:translate-x-0.5" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<Users className="size-6" />} title="ยังไม่มีทีม" text="สร้างทีมสำหรับกลุ่มโปรเจกต์หรือชมรมของคุณ แล้วเชิญเพื่อนเข้ามาทำงานด้วยกัน"
              action={<Button onClick={() => setOpen(true)}><Plus className="size-4" />สร้างทีม</Button>} />
          )}
        </Panel>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="สร้างทีมใหม่">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="ชื่อทีม" error={errors.name}>
            {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.name} className={inputClass} placeholder="เช่น Dev Team" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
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
