"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CircleCheckBig, ClipboardCheck, Download, FileArchive, FileImage, FileText, History, Link2, Paperclip, RotateCcw, SendHorizontal, Undo2, Upload, X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { deleteFiles, formatBytes, getFile, makeThumbnail, saveFile } from "@/lib/file-store";
import { downloadFile } from "@/lib/remote";
import { canReview, canSubmit, latestSubmission, useStore } from "@/lib/store";
import { REVIEW_LABEL, type Attachment, type ReviewStatus, type Submission, type Task } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";
import { ALLOWED_EXT, MAX_FILE_BYTES, submissionSchema } from "@/lib/validations";
import { useToast } from "./providers";
import { Avatar, Button, Modal } from "./ui";

const uid = () => Math.random().toString(36).slice(2, 10);

const REVIEW_PILL: Record<ReviewStatus, string> = {
  submitted: "bg-accent/15 text-accent-fg",
  in_review: "bg-info/12 text-info-fg",
  revision_requested: "bg-danger/14 text-danger-fg",
  approved: "bg-brand/15 text-brand-fg",
};

export function ReviewPill({ status, version }: { status: ReviewStatus; version?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", REVIEW_PILL[status])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />{REVIEW_LABEL[status]}{version ? ` · ครั้งที่ ${version}` : ""}
    </span>
  );
}

/** Small badge on a Kanban card so the board shows where each piece of work is in review. */
export function CardReviewBadge({ task }: { task: Task }) {
  const { db, me } = useStore();
  const sub = latestSubmission(db, task.id);
  if (!sub || sub.status === "approved") return null;
  if (task.status === "review" && canReview(db, sub, me?.id ?? null))
    return <span className="rounded-md bg-warn/15 px-1.5 py-0.5 text-[11px] font-semibold text-warn-fg">รอคุณรีวิว</span>;
  if (sub.status === "revision_requested" && task.status !== "review")
    return <span className="rounded-md bg-danger/14 px-1.5 py-0.5 text-[11px] font-semibold text-danger-fg">ต้องแก้ไข</span>;
  if (sub.status === "in_review") return <span className="rounded-md bg-info/12 px-1.5 py-0.5 text-[11px] font-medium text-info-fg">กำลังรีวิว</span>;
  if (sub.status === "submitted" && sub.version > 1) return <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[11px] font-medium text-accent-fg">ส่งครั้งที่ {sub.version}</span>;
  return null;
}

/* ---------- Attachments ---------- */

function FileIcon({ type }: { type: string }) {
  if (type.startsWith("image/")) return <FileImage className="size-5 text-info-fg" aria-hidden />;
  if (type.includes("zip")) return <FileArchive className="size-5 text-warn-fg" aria-hidden />;
  return <FileText className="size-5 text-accent-fg" aria-hidden />;
}

function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

function Attachments({ sub }: { sub: Submission }) {
  const toast = useToast();
  const [viewing, setViewing] = useState<{ name: string; src: string } | null>(null);

  const open = async (f: Attachment) => {
    if (!f.stored) {
      if (f.preview) setViewing({ name: f.name, src: f.preview });
      else toast("ไฟล์ตัวอย่างในเดโม ไม่มีไฟล์จริงให้เปิด");
      return;
    }
    const blob = f.path ? await downloadFile(f.path) : await getFile(f.id);
    if (!blob) return toast(f.path ? "เปิดไฟล์ไม่สำเร็จ ลองใหม่อีกครั้ง" : "ไม่พบไฟล์นี้ในเบราว์เซอร์เครื่องนี้", true);
    const url = URL.createObjectURL(blob);
    if (f.type.startsWith("image/")) setViewing({ name: f.name, src: url });
    else {
      const a = document.createElement("a");
      a.href = url;
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
  };

  const images = sub.files.filter((f) => f.preview);
  const others = sub.files.filter((f) => !f.preview);

  return (
    <>
      {images.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {images.map((f) => (
            <button key={f.id} onClick={() => open(f)} className="group relative cursor-zoom-in overflow-hidden rounded-lg border border-line" aria-label={`ดูภาพ ${f.name}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL thumbnail */}
              <img src={f.preview} alt="" className="aspect-[16/10] w-full object-cover transition duration-300 group-hover:scale-105" />
              <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-1 text-left text-[11px] text-white">{f.name}</span>
            </button>
          ))}
        </div>
      )}
      {(others.length > 0 || sub.links.length > 0) && (
        <ul className="mt-3 flex flex-col gap-1.5">
          {others.map((f) => (
            <li key={f.id}>
              <button onClick={() => open(f)} className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 text-left text-sm transition hover:border-accent/50">
                <FileIcon type={f.type} />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{f.name}</span><span className="text-xs text-muted">{formatBytes(f.size)}{!f.stored && " · ไฟล์ตัวอย่าง"}</span></span>
                <Download className="size-4 text-muted" aria-hidden />
              </button>
            </li>
          ))}
          {sub.links.map((l) => (
            <li key={l}>
              <a href={l} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm transition hover:border-accent/50">
                <Link2 className="size-5 text-brand-fg" aria-hidden />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{hostOf(l)}</span><span className="block truncate text-xs text-muted">{l}</span></span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.name ?? "ภาพตัวอย่าง"}>
        {/* eslint-disable-next-line @next/next/no-img-element -- blob/data URL from the user's own upload */}
        {viewing && <img src={viewing.src} alt={viewing.name} className="max-h-[70vh] w-full rounded-lg object-contain" />}
      </Modal>
    </>
  );
}

/** One version of the work: who sent it, the note, files, links and the reviewer's answer. */
function SubmissionCard({ sub, compact }: { sub: Submission; compact?: boolean }) {
  const { db } = useStore();
  const sender = db.profiles.find((p) => p.id === sub.submitter_id);
  const reviewer = db.profiles.find((p) => p.id === sub.reviewer_id);
  return (
    <div className={cn("rounded-xl border border-line bg-panel-2/60 p-4", compact && "p-3")}>
      <div className="flex items-center gap-2.5">
        <Avatar user={sender} size={28} />
        <p className="min-w-0 flex-1 text-xs text-muted"><b className="text-text">{sender?.username}</b> ส่งครั้งที่ {sub.version} · {timeAgo(sub.created_at)}</p>
        <ReviewPill status={sub.status} />
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{sub.note}</p>
      <Attachments sub={sub} />
      {sub.reviewed_at && (
        <div className={cn("mt-3 rounded-lg border-l-2 px-3 py-2 text-sm", sub.status === "approved" ? "border-brand bg-brand/8" : "border-danger bg-danger/8")}>
          <p className="text-xs text-muted"><b className="text-text">{reviewer?.username ?? "ผู้รีวิว"}</b> {sub.status === "approved" ? "อนุมัติแล้ว" : "ขอให้แก้ไข"} · {timeAgo(sub.reviewed_at)}</p>
          {sub.feedback && <p className="mt-0.5 whitespace-pre-wrap">{sub.feedback}</p>}
        </div>
      )}
    </div>
  );
}

/* ---------- Submit form ---------- */

type Pending = { id: string; file: File; preview?: string };

function SubmitForm({ task, version, onDone }: { task: Task; version: number; onDone: () => void }) {
  const { act } = useStore();
  const toast = useToast();
  const [note, setNote] = useState("");
  const [links, setLinks] = useState<string[]>([]);
  const [linkInput, setLinkInput] = useState("");
  const [files, setFiles] = useState<Pending[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const addFiles = async (list: FileList | File[]) => {
    const problems: string[] = [];
    const accepted: Pending[] = [];
    for (const file of Array.from(list)) {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ALLOWED_EXT.includes(ext)) { problems.push(`${file.name}: ไม่รองรับไฟล์ .${ext}`); continue; }
      if (!file.size) { problems.push(`${file.name}: ไฟล์ว่าง`); continue; }
      if (file.size > MAX_FILE_BYTES) { problems.push(`${file.name}: ใหญ่เกิน 10 MB`); continue; }
      accepted.push({ id: uid(), file, preview: await makeThumbnail(file) });
    }
    setFiles((cur) => {
      const next = [...cur, ...accepted];
      if (next.length > 5) problems.push("แนบไฟล์ได้ไม่เกิน 5 ไฟล์");
      return next.slice(0, 5);
    });
    setErrors((e) => ({ ...e, files: problems.join(" · "), attachments: "" }));
  };

  const addLink = () => {
    const v = linkInput.trim();
    if (!v) return;
    const r = submissionSchema.shape.links.element.safeParse(v);
    if (!r.success) return setErrors((e) => ({ ...e, links: r.error.issues[0].message }));
    if (links.length >= 5) return setErrors((e) => ({ ...e, links: "แนบลิงก์ได้ไม่เกิน 5 ลิงก์" }));
    setLinks([...new Set([...links, v])]);
    setLinkInput("");
    setErrors((e) => ({ ...e, links: "", attachments: "" }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pendingLink = linkInput.trim() ? [linkInput.trim()] : [];
    const r = submissionSchema.safeParse({ note, links: [...new Set([...links, ...pendingLink])], fileCount: files.length });
    if (!r.success) {
      const map: Record<string, string> = {};
      for (const i of r.error.issues) map[String(i.path[0])] ??= i.message;
      return setErrors(map);
    }
    setBusy(true);
    try {
      await Promise.all(files.map((f) => saveFile(f.id, f.file)));
    } catch {
      setBusy(false);
      return setErrors({ files: "บันทึกไฟล์ไม่สำเร็จ พื้นที่ในเบราว์เซอร์อาจเต็ม" });
    }
    const attachments: Attachment[] = files.map((f) => ({ id: f.id, name: f.file.name, size: f.file.size, type: f.file.type || "application/octet-stream", preview: f.preview, stored: true }));
    const problem = await act({ type: "submitWork", taskId: task.id, note: r.data.note, links: r.data.links, files: attachments });
    setBusy(false);
    if (problem) return setErrors({ attachments: problem });
    toast(`ส่งงานครั้งที่ ${version} ให้รีวิวแล้ว`);
    onDone();
  };

  return (
    <motion.form onSubmit={submit} noValidate initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden">
      <div className="mt-3 flex flex-col gap-4 rounded-xl border border-brand/30 bg-brand/[0.04] p-4">
        <div>
          <label htmlFor="sub-note" className="text-sm font-medium">รายละเอียดการส่งงาน</label>
          <textarea id="sub-note" rows={3} value={note} onChange={(e) => { setNote(e.target.value); setErrors((x) => ({ ...x, note: "" })); }}
            placeholder={version > 1 ? "แก้อะไรไปบ้างตาม feedback" : "ทำอะไรไปบ้าง ทดสอบอย่างไร มีอะไรให้ผู้รีวิวดูเป็นพิเศษ"}
            aria-invalid={!!errors.note} aria-describedby={errors.note ? "sub-note-err" : undefined}
            className="mt-1.5 w-full resize-y rounded-xl border border-line bg-base px-3.5 py-2.5 text-sm outline-none transition focus:border-brand/60" />
          {errors.note && <p id="sub-note-err" role="alert" className="mt-1 text-xs text-danger-fg">{errors.note}</p>}
        </div>

        <div>
          <p className="text-sm font-medium">ไฟล์งาน</p>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
            className={cn("mt-1.5 grid place-items-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition", dragOver ? "border-brand bg-brand/10" : "border-line")}>
            <Upload className="mb-1.5 size-5 text-muted" aria-hidden />
            <p className="text-sm">ลากไฟล์มาวาง หรือ <button type="button" onClick={() => picker.current?.click()} className="cursor-pointer font-semibold text-brand-fg underline-offset-2 hover:underline">เลือกไฟล์</button></p>
            <p className="mt-0.5 text-xs text-muted">PDF, DOCX, ZIP, PNG, JPG และอื่นๆ · ไม่เกิน 10 MB ต่อไฟล์ · สูงสุด 5 ไฟล์</p>
            <input ref={picker} type="file" multiple hidden accept={ALLOWED_EXT.map((x) => "." + x).join(",")} onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
          </div>
          {errors.files && <p role="alert" className="mt-1 text-xs text-danger-fg">{errors.files}</p>}
          <AnimatePresence initial={false}>
            {files.map((f) => (
              <motion.div key={f.id} layout initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }}
                className="mt-2 flex items-center gap-3 rounded-lg border border-line bg-panel px-3 py-2 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail */}
                {f.preview ? <img src={f.preview} alt="" className="size-9 rounded object-cover" /> : <FileIcon type={f.file.type} />}
                <span className="min-w-0 flex-1"><span className="block truncate">{f.file.name}</span><span className="text-xs text-muted">{formatBytes(f.file.size)}</span></span>
                <button type="button" onClick={() => setFiles(files.filter((x) => x.id !== f.id))} aria-label={`เอา ${f.file.name} ออก`} className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-danger-fg"><X className="size-4" /></button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <div>
          <label htmlFor="sub-link" className="text-sm font-medium">ลิงก์ (GitHub, Google Drive, Figma…)</label>
          <div className="mt-1.5 flex gap-2">
            <input id="sub-link" value={linkInput} onChange={(e) => { setLinkInput(e.target.value); setErrors((x) => ({ ...x, links: "" })); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(); } }}
              placeholder="https://github.com/…/pull/12" inputMode="url"
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-line bg-base px-3 text-sm outline-none transition focus:border-brand/60" />
            <Button type="button" variant="ghost" size="sm" onClick={addLink}>เพิ่ม</Button>
          </div>
          {errors.links && <p role="alert" className="mt-1 text-xs text-danger-fg">{errors.links}</p>}
          {links.map((l) => (
            <div key={l} className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm">
              <Link2 className="size-4 shrink-0 text-brand-fg" aria-hidden /><span className="min-w-0 flex-1 truncate">{l}</span>
              <button type="button" onClick={() => setLinks(links.filter((x) => x !== l))} aria-label="เอาลิงก์ออก" className="grid size-7 cursor-pointer place-items-center rounded text-muted hover:text-danger-fg"><X className="size-4" /></button>
            </div>
          ))}
        </div>

        {errors.attachments && <p role="alert" className="text-sm text-danger-fg">{errors.attachments}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onDone}>ยกเลิก</Button>
          <Button type="submit" disabled={busy}><SendHorizontal className="size-4" />{busy ? "กำลังส่ง…" : `ส่งงานให้รีวิว${version > 1 ? ` (ครั้งที่ ${version})` : ""}`}</Button>
        </div>
      </div>
    </motion.form>
  );
}

/* ---------- Reviewer actions ---------- */

const CONFETTI = ["var(--brand)", "var(--accent)", "var(--warn)", "var(--pink)", "var(--info)"];

/** Shown where the approve button was: a check that draws itself, with one burst of confetti. */
function ApprovedBurst() {
  const reduced = useReducedMotion();
  return (
    <div className="relative mt-4 grid place-items-center py-6" aria-hidden>
      {!reduced && Array.from({ length: 20 }, (_, i) => {
        const angle = (i / 20) * Math.PI * 2;
        const distance = 60 + (i % 3) * 25;
        return (
          <motion.span key={i} className="absolute h-2.5 w-1.5 rounded-[1px]" style={{ background: CONFETTI[i % CONFETTI.length] }}
            initial={{ x: 0, y: 0, opacity: 1 }}
            animate={{ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance * 0.7 + 20, rotate: i * 47, opacity: 0 }}
            transition={{ duration: 1.1, ease: "easeOut", opacity: { delay: 0.6, duration: 0.5 } }} />
        );
      })}
      <motion.svg viewBox="0 0 48 48" className="size-14 text-brand-fg" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round"
        initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
        <circle cx="24" cy="24" r="21" className="fill-brand/15" />
        <motion.path d="M15 25l6.5 6.5L34 18" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.15, duration: 0.35, ease: "easeOut" }} />
      </motion.svg>
    </div>
  );
}

function ReviewActions({ sub, onApprove }: { sub: Submission; onApprove: () => void }) {
  const { me, act } = useStore();
  const toast = useToast();
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const started = useRef(false); // ask once: a refused request must not repeat forever

  // Opening a submission moves it from "ส่งแล้ว" to "กำลังรีวิว", so the sender knows someone is on it.
  // Your own work stays "ส่งแล้ว", so you can still withdraw it.
  useEffect(() => {
    if (sub.status !== "submitted" || sub.submitter_id === me?.id || started.current) return;
    started.current = true;
    act({ type: "startReview", submissionId: sub.id });
  }, [sub.id, sub.status, sub.submitter_id, me?.id, act]);

  const decide = async (decision: "approve" | "revise") => {
    if (decision === "revise" && feedback.trim().length < 5) return setError("บอกสิ่งที่ต้องแก้อย่างน้อย 5 ตัวอักษร เพื่อให้สมาชิกแก้ได้ตรงจุด");
    setBusy(true);
    const problem = await act({ type: "reviewSubmission", submissionId: sub.id, decision, feedback });
    setBusy(false);
    if (problem) return setError(problem);
    if (decision === "approve") onApprove();
    toast(decision === "approve" ? "อนุมัติงานแล้ว งานย้ายไป “เสร็จสิ้น”" : "ส่งกลับให้แก้ไขแล้ว");
  };

  return (
    <div className="mt-3 rounded-xl border border-warn/35 bg-warn/[0.06] p-4">
      <p className="flex items-center gap-2 text-sm font-semibold"><ClipboardCheck className="size-4 text-warn-fg" aria-hidden />รีวิวงานนี้</p>
      <label htmlFor="fb" className="sr-only">ความคิดเห็นถึงผู้ส่ง</label>
      <textarea id="fb" rows={3} maxLength={1000} value={feedback} onChange={(e) => { setFeedback(e.target.value); setError(""); }}
        placeholder="ความคิดเห็น (จำเป็นเมื่อขอให้แก้ไข)" aria-invalid={!!error}
        className="mt-2 w-full resize-y rounded-xl border border-line bg-base px-3.5 py-2.5 text-sm outline-none transition focus:border-brand/60" />
      {error && <p role="alert" className="mt-1 text-xs text-danger-fg">{error}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="danger" disabled={busy} onClick={() => decide("revise")}><RotateCcw className="size-4" />ขอให้แก้ไข</Button>
        <Button disabled={busy} onClick={() => decide("approve")}><CircleCheckBig className="size-4" />อนุมัติ</Button>
      </div>
    </div>
  );
}

/* ---------- The whole section inside the task drawer ---------- */

export function ReviewSection({ task }: { task: Task }) {
  const { db, me, act } = useStore();
  const toast = useToast();
  const [composing, setComposing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [justApproved, setJustApproved] = useState(false);

  const subs = db.submissions.filter((s) => s.task_id === task.id).sort((a, b) => b.version - a.version);
  const latest = subs[0];
  // The latest version is shown on its own while it is being reviewed or once approved; otherwise it belongs in the history.
  const latestShown = task.status === "review" || (task.status === "done" && latest?.status === "approved");
  const older = latestShown ? subs.slice(1) : subs;
  const project = db.projects.find((p) => p.id === task.project_id);
  const reviewers = db.team_members
    .filter((m) => m.team_id === project?.team_id && (m.role === "owner" || m.role === "admin") && m.user_id !== latest?.submitter_id)
    .map((m) => db.profiles.find((p) => p.id === m.user_id)!.username);
  const mayReview = canReview(db, latest, me?.id ?? null);
  const maySubmit = canSubmit(db, task, me?.id ?? null);
  const nextVersion = (latest?.version ?? 0) + 1;

  return (
    <section aria-labelledby="review-h" className="mb-6">
      <h3 id="review-h" className="mb-3 flex items-center gap-2 font-semibold"><Paperclip className="size-4 text-brand-fg" aria-hidden />การส่งงานและการรีวิว</h3>

      {/* Revision requested: show what to fix above everything else */}
      {latest?.status === "revision_requested" && task.status !== "review" && (
        <div className="mb-3 rounded-xl border border-danger/35 bg-danger/[0.07] p-4 text-sm">
          <p className="font-semibold text-danger-fg">ต้องแก้ไข (ครั้งที่ {latest.version})</p>
          <p className="mt-1 whitespace-pre-wrap">{latest.feedback}</p>
        </div>
      )}

      {task.status === "review" && latest && (
        <>
          <p className="mb-2 text-xs text-muted">
            {latest.status === "in_review"
              ? <>{db.profiles.find((p) => p.id === latest.reviewer_id)?.username} กำลังรีวิว</>
              : mayReview && latest.submitter_id === me?.id
                ? <>ทีมนี้ไม่มีเจ้าของหรือแอดมินคนอื่น คุณจึงอนุมัติงานของตัวเองได้</>
                : <>รอ {reviewers.join(" หรือ ") || "หัวหน้าทีม"} รีวิว</>}
          </p>
          <SubmissionCard sub={latest} />
          {mayReview && <ReviewActions key={latest.id} sub={latest} onApprove={() => setJustApproved(true)} />}
          {latest.submitter_id === me?.id && latest.status === "submitted" && (
            <Button variant="ghost" size="sm" className="mt-3" onClick={async () => { const problem = await act({ type: "withdrawSubmission", submissionId: latest.id }); if (problem) return toast(problem, true); deleteFiles(latest.files.filter((f) => f.stored).map((f) => f.id)).catch(() => {}); toast("ยกเลิกการส่งแล้ว งานกลับไป “กำลังดำเนินการ”"); }}>
              <Undo2 className="size-4" />ยกเลิกการส่ง
            </Button>
          )}
        </>
      )}

      {task.status === "done" && latest?.status === "approved" && <SubmissionCard sub={latest} />}
      {task.status === "done" && justApproved && <ApprovedBurst />}
      {task.status === "done" && !latest && <p className="text-sm text-muted">งานนี้ปิดไปก่อนมีระบบรีวิวงาน จึงไม่มีประวัติการส่ง</p>}

      {(task.status === "todo" || task.status === "doing") && (
        maySubmit ? (
          <AnimatePresence initial={false} mode="wait">
            {composing
              ? <SubmitForm key="form" task={task} version={nextVersion} onDone={() => setComposing(false)} />
              : (
                <motion.div key="btn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Button className="w-full" onClick={() => setComposing(true)}>
                    <SendHorizontal className="size-4" />{nextVersion > 1 ? `ส่งงานที่แก้แล้ว (ครั้งที่ ${nextVersion})` : "ส่งงานให้รีวิว"}
                  </Button>
                  <p className="mt-2 text-center text-xs text-muted">แนบไฟล์หรือลิงก์ แล้วหัวหน้าทีมจะรีวิวและอนุมัติ งานจึงจะย้ายไป “เสร็จสิ้น”</p>
                </motion.div>
              )}
          </AnimatePresence>
        ) : (
          <p className="text-sm text-muted">
            {task.assignee_id ? `${db.profiles.find((p) => p.id === task.assignee_id)?.username} เป็นผู้ส่งงานนี้เมื่อทำเสร็จ` : "ยังไม่มีการส่งงาน"}
          </p>
        )
      )}

      {older.length > 0 && (
        <div className="mt-4">
          <button onClick={() => setShowHistory(!showHistory)} aria-expanded={showHistory}
            className="flex cursor-pointer items-center gap-2 text-sm font-medium text-muted transition hover:text-text">
            <History className="size-4" aria-hidden />{showHistory ? "ซ่อน" : "ดู"}ประวัติการส่ง ({older.length} ครั้ง)
          </button>
          <AnimatePresence initial={false}>
            {showHistory && (
              <motion.ol initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-3 flex flex-col gap-2 overflow-hidden">
                {older.map((s) => <li key={s.id}><SubmissionCard sub={s} compact /></li>)}
              </motion.ol>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}

