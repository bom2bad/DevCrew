"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, CircleCheckBig, Folder, KeyRound, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useToast } from "@/components/providers";
import { AvatarStack, Button, EmptyState, Field, inputClass, Modal, PageHeader, Panel, PanelTitle } from "@/components/ui";
import { ProjectCard } from "@/components/widgets";
import { DEMO_JOIN_CODE, isOnServer, teamByCode, useStore } from "@/lib/store";
import { supabase, teamError } from "@/lib/supabase";
import { ROLE_LABEL } from "@/lib/types";
import { cn, projectProgress } from "@/lib/utils";
import { fieldErrors, teamSchema } from "@/lib/validations";

type ProjectTab = "active" | "done";
const TABS = [
  { id: "active" as const, label: "กำลังทำ", icon: Folder },
  { id: "done" as const, label: "เสร็จแล้ว", icon: CircleCheckBig },
];

function ProjectsView() {
  const { db, me, myTeamIds, roleIn, dispatch, refresh } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const [modal, setModal] = useState<"create" | "join" | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const teams = db.teams.filter((t) => myTeamIds.includes(t.id));
  const projects = db.projects.filter((p) => myTeamIds.includes(p.team_id));
  // "Done" is derived from the tasks (every task finished), same rule as the status pill on the card.
  const isDone = (id: string) => projectProgress(db.tasks.filter((t) => t.project_id === id)).status === "done";
  const finished = projects.filter((p) => isDone(p.id));
  const ongoing = projects.filter((p) => !isDone(p.id));

  // The tab lives in the URL (?tab=done) so it can be linked and survives refresh.
  const tab: ProjectTab = params.get("tab") === "done" ? "done" : "active";
  const setTab = (t: ProjectTab) => router.replace(t === "done" ? "/projects?tab=done" : "/projects", { scroll: false });
  const shown = tab === "done" ? finished : ongoing;

  const online = isOnServer(me?.id ?? null);
  const open = (m: typeof modal) => { setErrors({}); setModal(m); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = teamSchema.safeParse(form);
    if (!r.success) return setErrors(fieldErrors(r.error));
    if (online) {
      setBusy(true);
      const { error } = await supabase.rpc("create_team", { p_name: r.data.name, p_description: r.data.description });
      if (!error) await refresh();
      setBusy(false);
      if (error) return setErrors({ name: teamError(error) });
    } else dispatch({ type: "createTeam", ...r.data });
    toast(`สร้างทีม "${r.data.name}" แล้ว`);
    open(null);
    setForm({ name: "", description: "" });
  };

  const joined = (teamId: string) => {
    toast("เข้าร่วมทีมแล้ว");
    open(null);
    setCode("");
    router.push(`/teams/${teamId}`);
  };

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return setErrors({ code: "ใส่โค้ดที่ได้จากหัวหน้าทีม" });
    if (!online) {
      const team = teamByCode(db, code);
      if (!team || roleIn(team.id)) return setErrors({ code: teamError(team ? { code: "23505" } : { message: "invalid code" }) });
      dispatch({ type: "joinTeam", code });
      return joined(team.id);
    }
    setErrors({}); // so a second wrong try shakes the field again
    setBusy(true);
    const { data: teamId, error } = await supabase.rpc("join_team", { p_code: code });
    if (!error) await refresh();
    setBusy(false);
    if (error) return setErrors({ code: teamError(error) });
    joined(teamId);
  };

  const joinButton = <Button variant="ghost" onClick={() => open("join")}><KeyRound className="size-4" />ใส่โค้ดเข้าทีม</Button>;

  return (
    <>
      <PageHeader title="โปรเจกต์" sub="โปรเจกต์และทีมทั้งหมดที่คุณเป็นสมาชิก"
        action={<div className="flex flex-wrap gap-2">{joinButton}<Button onClick={() => open("create")}><Plus className="size-4" />สร้างทีม</Button></div>} />

      {/* Projects take the main column; teams sit beside them on wide screens instead of leaving empty space */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel>
          <PanelTitle icon={<Folder />} right={`${projects.length} โปรเจกต์`}>โปรเจกต์ของฉัน</PanelTitle>
          <div role="tablist" aria-label="สถานะโปรเจกต์" className="mb-5 flex w-fit rounded-xl border border-line bg-base p-1">
            {TABS.map((t) => {
              const active = tab === t.id;
              const Icon = t.icon;
              return (
                <button key={t.id} role="tab" aria-selected={active} onClick={() => setTab(t.id)}
                  className={cn("relative flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors", active ? "text-brand-fg" : "text-muted hover:text-text")}>
                  {active && <motion.span layoutId="project-tab" transition={{ type: "spring", stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-lg border border-brand/30 bg-brand/12" />}
                  <Icon className="relative size-4" aria-hidden />
                  <span className="relative">{t.label}</span>
                  <span className="relative rounded-full bg-panel-2 px-1.5 text-xs tabular-nums text-muted">{t.id === "done" ? finished.length : ongoing.length}</span>
                </button>
              );
            })}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={tab} role="tabpanel" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
              {shown.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {shown.map((p, i) => (
                    <motion.div key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="flex [&>a]:w-full">
                      <ProjectCard project={p} />
                    </motion.div>
                  ))}
                </div>
              ) : tab === "done" ? (
                <EmptyState icon={<CircleCheckBig className="size-6" />} title="ยังไม่มีโปรเจกต์ที่เสร็จ" text="โปรเจกต์จะย้ายมาอยู่ที่นี่เองเมื่องานทุกงานในโปรเจกต์อยู่ในคอลัมน์ “เสร็จสิ้น”" />
              ) : (
                <EmptyState icon={<Folder className="size-6" />} title="ไม่มีโปรเจกต์ที่กำลังทำ" text="เข้าไปในทีมแล้วกด “โปรเจกต์ใหม่” เพื่อเริ่มโปรเจกต์ถัดไป" />
              )}
            </motion.div>
          </AnimatePresence>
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
                        <p className="flex items-center gap-2 font-semibold group-hover:text-brand-fg">
                          <span className="truncate">{t.name}</span>
                          <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent-fg">{ROLE_LABEL[roleIn(t.id)!]}</span>
                        </p>
                        <p className="truncate text-sm text-muted">{t.description || "ไม่มีคำอธิบาย"} · {count} โปรเจกต์</p>
                      </div>
                      <AvatarStack users={members} />
                      <ChevronRight className="size-4 text-muted transition group-hover:translate-x-0.5" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<Users className="size-6" />} title="ยังไม่มีทีม" text="สร้างทีมสำหรับโปรเจกต์ของคุณ แล้วเชิญเพื่อนร่วมทีมเข้ามาทำงานด้วยกัน"
              action={<div className="flex flex-wrap justify-center gap-2">{joinButton}<Button onClick={() => open("create")}><Plus className="size-4" />สร้างทีม</Button></div>} />
          )}
        </Panel>
      </div>

      <Modal open={modal === "join"} onClose={() => open(null)} title="เข้าทีมด้วยโค้ด">
        <form onSubmit={join} className="flex flex-col gap-4" noValidate>
          <Field label="โค้ดเชิญ" error={errors.code} hint={online ? "ขอโค้ด 8 ตัวจากเจ้าของทีมหรือแอดมิน" : `บัญชีเดโมลองใส่ ${DEMO_JOIN_CODE.slice(0, 4)}-${DEMO_JOIN_CODE.slice(4)} เพื่อเข้าทีม Design System`}>
            {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.code} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} className={`${inputClass} font-mono uppercase tracking-widest`} placeholder="XXXX-XXXX" value={code} onChange={(e) => { setCode(e.target.value); setErrors({}); }} />}
          </Field>
          <Button type="submit" disabled={busy} className="mt-2">เข้าร่วมทีม</Button>
        </form>
      </Modal>

      <Modal open={modal === "create"} onClose={() => open(null)} title="สร้างทีมใหม่">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="ชื่อทีม" error={errors.name}>
            {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.name} className={inputClass} maxLength={60} placeholder="เช่น Dev Team" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
          </Field>
          <Field label="คำอธิบาย (ไม่บังคับ)" error={errors.description}>
            {(id, d) => <textarea id={id} aria-describedby={d} rows={3} maxLength={200} className={`${inputClass} py-2.5`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
          </Field>
          <Button type="submit" disabled={busy} className="mt-2">สร้างทีม</Button>
        </form>
      </Modal>
    </>
  );
}

export default function ProjectsPage() {
  return <Suspense><ProjectsView /></Suspense>;
}
