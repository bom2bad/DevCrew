"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, FolderPlus, Lock, LogOut, MessageCircle, Trash2, UserMinus, UserPlus } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ActivityFeed } from "@/components/activity-feed";
import { ConfirmDelete } from "@/components/confirm-delete";
import { InviteCode } from "@/components/invite-code";
import { useToast } from "@/components/providers";
import { Avatar, Button, EmptyState, Field, inputClass, Modal, PageHeader, Progress } from "@/components/ui";
import { isOnServer, useStore } from "@/lib/store";
import { supabase, teamError } from "@/lib/supabase";
import { ROLE_LABEL, type Profile, type Role } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { fieldErrors, projectSchema } from "@/lib/validations";

export default function TeamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { db, me, roleIn, dispatch, act, refresh } = useStore();
  const toast = useToast();
  const [modal, setModal] = useState<"project" | "invite" | null>(null);
  const [form, setForm] = useState({ name: "", description: "", deadline: "" });
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const online = isOnServer(id);
  const router = useRouter();

  const team = db.teams.find((t) => t.id === id);
  const myRole = roleIn(id);

  // Same rule as the RLS policy: non-members can't see the team at all.
  if (!team || !myRole) {
    return (
      <EmptyState icon={<Lock className="size-6" />} title="ไม่พบทีมนี้" text="ทีมอาจถูกลบ หรือคุณไม่ได้เป็นสมาชิก ขอโค้ดเชิญจากเจ้าของทีมแล้วใส่ในหน้าโปรเจกต์"
        action={<Link href="/projects" className="text-sm font-semibold text-brand-fg underline-offset-4 hover:underline">กลับไปหน้าโปรเจกต์</Link>} />
    );
  }

  const canManage = myRole === "owner" || myRole === "admin";
  const members = db.team_members.filter((m) => m.team_id === id);
  const projects = db.projects.filter((p) => p.team_id === id);

  const close = () => { setModal(null); setErrors({}); };

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = projectSchema.safeParse(form);
    if (!r.success) return setErrors(fieldErrors(r.error));
    setBusy(true);
    const problem = await act({ type: "createProject", teamId: id, ...r.data });
    setBusy(false);
    if (problem) return toast(problem, true);
    toast(`สร้างโปรเจกต์ "${r.data.name}" แล้ว`);
    setForm({ name: "", description: "", deadline: "" });
    close();
  };

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (online) {
      setBusy(true);
      const { error } = await supabase.rpc("invite_member", { p_team: id, p_email: email });
      if (!error) await refresh();
      setBusy(false);
      if (error) return setErrors({ email: teamError(error) });
      toast("เพิ่มสมาชิกเข้าทีมแล้ว");
      setEmail("");
      return close();
    }
    const user = db.profiles.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
    if (!user) return setErrors({ email: "ไม่พบผู้ใช้ที่ใช้อีเมลนี้ ให้เพื่อนสมัครสมาชิกก่อน" });
    if (members.some((m) => m.user_id === user.id)) return setErrors({ email: `${user.username} อยู่ในทีมแล้ว` });
    dispatch({ type: "inviteMember", teamId: id, email });
    toast(`เพิ่ม ${user.username} เข้าทีมแล้ว`);
    setEmail("");
    close();
  };

  const setRole = async (userId: string, name: string, role: Role) => {
    // .single() turns "no row changed" (not allowed, or already gone) into an error.
    if (online && (await supabase.from("team_members").update({ role }).eq("team_id", id).eq("user_id", userId).select("id").single()).error) {
      return toast("เปลี่ยนบทบาทไม่สำเร็จ ลองใหม่อีกครั้ง", true);
    }
    dispatch({ type: "setRole", teamId: id, userId, role });
    toast(`เปลี่ยนบทบาท ${name} แล้ว`);
  };

  const removeMember = async (user: Profile) => {
    setBusy(true);
    const problem = await act({ type: "removeMember", teamId: id, userId: user.id });
    setBusy(false);
    setRemoving(null);
    if (problem) return toast("ทำไม่สำเร็จ ลองใหม่อีกครั้ง", true);
    if (user.id !== me?.id) return toast(`นำ ${user.username} ออกจากทีมแล้ว`);
    router.replace("/projects");
    toast(`ออกจากทีม “${team.name}” แล้ว`);
  };

  const deleteTeam = async () => {
    if (online && (await supabase.from("teams").delete().eq("id", id).select("id").single()).error) {
      return toast("ลบทีมไม่สำเร็จ ลองใหม่อีกครั้ง", true);
    }
    router.replace("/projects");
    dispatch({ type: "deleteTeam", teamId: id });
    toast(`ลบทีม “${team.name}” แล้ว`);
  };

  return (
    <>
      <Link href="/projects" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"><ArrowLeft className="size-4" />โปรเจกต์และทีม</Link>
      <PageHeader title={team.name} sub={team.description}
        action={canManage && <Button onClick={() => setModal("project")}><FolderPlus className="size-4" />โปรเจกต์ใหม่</Button>} />

      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="proj-h">
          <h2 id="proj-h" className="mb-4 text-xl font-semibold">โปรเจกต์</h2>
          {projects.length ? (
            <div className="flex flex-col gap-3">
              {projects.map((p) => {
                const tasks = db.tasks.filter((t) => t.project_id === p.id);
                const pct = tasks.length ? (tasks.filter((t) => t.status === "done").length / tasks.length) * 100 : 0;
                return (
                  <Link key={p.id} href={`/projects/${p.id}`} className="group rounded-2xl border border-line bg-panel p-5 transition hover:border-accent/60">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-semibold group-hover:text-brand-fg">{p.name}</h3>
                      <span className="shrink-0 text-sm text-muted">ส่ง {formatDate(p.deadline)}</span>
                    </div>
                    <p className="mb-4 mt-1 text-sm text-muted">{p.description}</p>
                    <div className="flex items-center gap-3"><div className="flex-1"><Progress value={pct} color="var(--accent)" /></div><span className="text-sm tabular-nums text-muted">{tasks.length} งาน</span></div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState icon={<FolderPlus className="size-6" />} title="ยังไม่มีโปรเจกต์"
              text={canManage ? "สร้างโปรเจกต์แรก แล้วเพิ่มงานลงบอร์ดได้ทันที" : "รอเจ้าของทีมหรือแอดมินสร้างโปรเจกต์"}
              action={canManage && <Button onClick={() => setModal("project")}>สร้างโปรเจกต์</Button>} />
          )}

          <h2 className="mb-4 mt-10 text-xl font-semibold">ประวัติการทำงานของทีม</h2>
          <div className="rounded-2xl border border-line bg-panel p-6"><ActivityFeed teamIds={[id]} limit={10} /></div>
        </section>

        <section aria-labelledby="mem-h" className="h-fit rounded-2xl border border-line bg-panel p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="mem-h" className="text-xl font-semibold">สมาชิก <span className="text-muted">({members.length})</span></h2>
            {canManage && (
              <button onClick={() => setModal("invite")} className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-brand-fg transition hover:bg-brand/10">
                <UserPlus className="size-4" />เชิญ
              </button>
            )}
          </div>
          <ul className="flex flex-col gap-1">
            <AnimatePresence initial={false}>
              {members.map((m) => {
                const u = db.profiles.find((p) => p.id === m.user_id)!;
                return (
                  <motion.li key={m.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <Avatar user={u} size={36} />
                    <div className="min-w-24 flex-1">
                      <p className="truncate text-sm font-semibold">{u.username}{u.id === me?.id && <span className="text-muted"> (คุณ)</span>}</p>
                      <p className="truncate text-xs text-muted">{u.title ?? "ยังไม่ระบุตำแหน่ง"}</p>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      {u.id !== me?.id && (
                        <Link href={`/chat?u=${u.id}`} aria-label={`ส่งข้อความถึง ${u.username}`} title="แชทส่วนตัว"
                          className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-brand/10 hover:text-brand-fg">
                          <MessageCircle className="size-4" />
                        </Link>
                      )}
                      {myRole === "owner" && m.role !== "owner" ? (
                        <select aria-label={`บทบาทของ ${u.username}`} value={m.role}
                          onChange={(e) => setRole(u.id, u.username, e.target.value as Role)}
                          className="min-h-9 cursor-pointer rounded-lg border border-line bg-base px-2 text-xs">
                          <option value="admin">แอดมิน</option>
                          <option value="member">สมาชิก</option>
                        </select>
                      ) : (
                        <span className="text-xs text-muted">{ROLE_LABEL[m.role]}</span>
                      )}
                      {canManage && u.id !== me?.id && m.role !== "owner" && (
                        <button type="button" onClick={() => setRemoving(u)} aria-label={`นำ ${u.username} ออกจากทีม`} title="นำออกจากทีม"
                          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-danger/10 hover:text-danger-fg">
                          <UserMinus className="size-4" />
                        </button>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          <p className="mt-4 border-t border-line pt-4 text-xs leading-relaxed text-muted">
            เจ้าของทีมเปลี่ยนบทบาทและลบทีมได้ · เจ้าของและแอดมินสร้างหรือลบโปรเจกต์ เชิญหรือนำสมาชิกออก และลบงานได้ · สมาชิกเพิ่มงาน ย้ายสถานะ และคอมเมนต์ได้
          </p>
          {myRole !== "owner" && <Button variant="danger" size="sm" className="mt-4" onClick={() => setRemoving(me)}><LogOut className="size-4" />ออกจากทีม</Button>}
          {myRole === "owner" && (
            <div className="mt-5 rounded-xl border border-danger/30 p-4">
              <p className="text-sm font-semibold text-danger-fg">ลบทีมนี้</p>
              <p className="mt-1 text-xs text-muted">โปรเจกต์ งาน และประวัติทั้งหมดของทีมจะถูกลบไปด้วย</p>
              <Button variant="danger" size="sm" className="mt-3" onClick={() => setConfirming(true)}><Trash2 className="size-4" />ลบทีม</Button>
            </div>
          )}
        </section>
      </div>

      <ConfirmDelete open={confirming} onClose={() => setConfirming(false)} title="ลบทีม" name={team.name}
        consequences={[`โปรเจกต์ ${projects.length} โปรเจกต์ และงาน ${db.tasks.filter((t) => projects.some((p) => p.id === t.project_id)).length} งาน`, `สมาชิก ${members.length} คนจะออกจากทีม (บัญชีของแต่ละคนยังอยู่)`, "ความคิดเห็น แชทกลุ่ม และประวัติการทำงานของทีม"]}
        onConfirm={deleteTeam} />
      <Modal open={!!removing} onClose={() => setRemoving(null)} title={removing?.id === me?.id ? "ออกจากทีม" : "นำสมาชิกออก"}>
        {removing && (
          <>
            <p className="leading-relaxed">
              {removing.id === me?.id ? "คุณ" : <><strong>{removing.username}</strong> </>}จะไม่เห็นโปรเจกต์ งาน และแชทกลุ่มของทีม “{team.name}” อีก งานที่รับผิดชอบอยู่จะยังเป็นชื่อเดิมจนกว่าจะมีคนเปลี่ยน
              {removing.id !== me?.id && " ถ้าไม่อยากให้กลับเข้ามาเอง ให้เปลี่ยนโค้ดเชิญด้วย"}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setRemoving(null)}>ยกเลิก</Button>
              <Button type="button" variant="danger" disabled={busy} onClick={() => removeMember(removing)}>{removing.id === me?.id ? "ออกจากทีม" : "นำออก"}</Button>
            </div>
          </>
        )}
      </Modal>
      <Modal open={modal === "project"} onClose={close} title="สร้างโปรเจกต์ใหม่">
        <form onSubmit={createProject} className="flex flex-col gap-4" noValidate>
          <Field label="ชื่อโปรเจกต์" error={errors.name}>
            {(fid, d) => <input id={fid} aria-describedby={d} aria-invalid={!!errors.name} maxLength={80} className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
          </Field>
          <Field label="รายละเอียด (ไม่บังคับ)">
            {(fid) => <textarea id={fid} rows={2} maxLength={300} className={`${inputClass} py-2.5`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
          </Field>
          <Field label="กำหนดส่ง" error={errors.deadline}>
            {(fid, d) => <input id={fid} type="date" aria-describedby={d} aria-invalid={!!errors.deadline} className={inputClass} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />}
          </Field>
          <Button type="submit" disabled={busy} className="mt-2">สร้างโปรเจกต์</Button>
        </form>
      </Modal>

      <Modal open={modal === "invite"} onClose={close} title="เชิญสมาชิกเข้าทีม">
        <InviteCode teamId={id} />
        <form onSubmit={invite} className="flex flex-col gap-4" noValidate>
          <Field label="อีเมลของเพื่อนร่วมทีม" error={errors.email} hint="ต้องเป็นอีเมลที่สมัครสมาชิก DevCrew แล้ว">
            {(fid, d) => <input id={fid} type="email" aria-describedby={d} aria-invalid={!!errors.email} className={inputClass} placeholder="teammate@example.com" value={email} onChange={(e) => { setEmail(e.target.value); setErrors({}); }} />}
          </Field>
          <Button type="submit" disabled={busy} className="mt-2">เชิญเข้าทีม</Button>
        </form>
      </Modal>
    </>
  );
}
