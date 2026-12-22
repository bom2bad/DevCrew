"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, CheckCheck, Lock, MessageCircle, Search, SendHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/providers";
import { Avatar, EmptyState } from "@/components/ui";
import { isOnServer, sharesTeam, useStore } from "@/lib/store";
import type { DirectMessage, Profile } from "@/lib/types";
import { cn, sameDay } from "@/lib/utils";

const time = (iso: string) => new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, today)) return "วันนี้";
  if (sameDay(d, yesterday)) return "เมื่อวาน";
  return d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

/** Short time for the conversation list: clock time today, otherwise the date. */
const listTime = (iso: string) => (sameDay(new Date(iso), new Date()) ? time(iso) : dayLabel(iso));

interface Conversation {
  user: Profile;
  last?: DirectMessage;
  unread: number;
  teams: string[];
}

function useConversations(): Conversation[] {
  const { db, me } = useStore();
  return useMemo(() => {
    if (!me) return [];
    const myTeams = db.team_members.filter((m) => m.user_id === me.id).map((m) => m.team_id);
    return db.profiles
      .filter((p) => sharesTeam(db, me.id, p.id))
      .map((user) => {
        const thread = db.messages.filter((m) => (m.sender_id === me.id && m.recipient_id === user.id) || (m.sender_id === user.id && m.recipient_id === me.id));
        const teams = db.team_members.filter((m) => m.user_id === user.id && myTeams.includes(m.team_id)).map((m) => db.teams.find((t) => t.id === m.team_id)!.name);
        return {
          user,
          last: thread.at(-1),
          unread: thread.filter((m) => m.recipient_id === me.id && !m.read_at).length,
          teams,
        };
      })
      // Most recent conversation first; people you have never messaged go last, by name.
      .sort((a, b) => (b.last?.created_at ?? "").localeCompare(a.last?.created_at ?? "") || a.user.username.localeCompare(b.user.username));
  }, [db, me]);
}

function ConversationList({ items, activeId }: { items: Conversation[]; activeId: string | null }) {
  const { me } = useStore();
  const [q, setQ] = useState("");
  const shown = items.filter((c) => c.user.username.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-line p-4">
        <h1 className="mb-3 text-xl font-bold">แชท</h1>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <label htmlFor="chat-q" className="sr-only">ค้นหาคนในทีม</label>
          <input id="chat-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาคนในทีม"
            className="min-h-10 w-full rounded-xl border border-line bg-base pl-9 pr-3 text-sm outline-none transition focus:border-brand/60" />
        </div>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-2" aria-label="รายชื่อแชท">
        {shown.map((c) => {
          const active = c.user.id === activeId;
          return (
            <li key={c.user.id}>
              <Link href={`/chat?u=${c.user.id}`} aria-current={active ? "page" : undefined}
                className={cn("relative flex items-center gap-3 rounded-xl px-3 py-3 transition", active ? "bg-brand/10" : "hover:bg-panel-2")}>
                {active && <motion.span layoutId="chat-active" className="absolute inset-y-2 left-0 w-1 rounded-full bg-brand" />}
                <Avatar user={c.user} size={42} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={cn("truncate text-sm", c.unread ? "font-bold" : "font-semibold")}>{c.user.username}</span>
                    {c.last && <span className={cn("shrink-0 text-[11px]", c.unread ? "text-brand-fg" : "text-muted")}>{listTime(c.last.created_at)}</span>}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("truncate text-xs", c.unread ? "text-text" : "text-muted")}>
                      {c.last ? `${c.last.sender_id === me?.id ? "คุณ: " : ""}${c.last.body}` : c.user.title ?? "เริ่มคุยกันได้เลย"}
                    </span>
                    {c.unread > 0 && <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-bold leading-5 text-[#0c1a12]">{c.unread}</span>}
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
        {!shown.length && <li className="px-3 py-6 text-center text-sm text-muted">{items.length ? "ไม่พบชื่อนี้" : "เข้าร่วมทีมก่อน แล้วจะคุยกับเพื่อนในทีมได้"}</li>}
      </ul>
    </div>
  );
}

function Thread({ conv }: { conv: Conversation }) {
  const { db, me, act } = useStore();
  const toast = useToast();
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const other = conv.user;

  const messages = useMemo(
    () => db.messages.filter((m) => (m.sender_id === me!.id && m.recipient_id === other.id) || (m.sender_id === other.id && m.recipient_id === me!.id)),
    [db.messages, me, other.id],
  );

  // Opening a conversation (or receiving a message while it is open) marks it as read.
  useEffect(() => {
    if (conv.unread) act({ type: "markRead", from: other.id });
  }, [conv.unread, other.id, act]);

  // Keep the newest message in view.
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, other.id]);

  useEffect(() => { input.current?.focus(); }, [other.id]);

  const send = () => {
    const body = text.trim();
    if (!body) return;
    act({ type: "sendMessage", to: other.id, body }).then((problem) => {
      if (!problem) return;
      setText((typed) => typed || body); // give the message back so it can be sent again
      toast("ส่งข้อความไม่สำเร็จ ลองใหม่อีกครั้ง", true);
    });
    setText("");
    input.current?.focus();
  };

  const lastMine = [...messages].reverse().find((m) => m.sender_id === me!.id);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Link href="/chat" aria-label="กลับไปรายชื่อแชท" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-text lg:hidden">
          <ArrowLeft className="size-5" />
        </Link>
        <Avatar user={other} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{other.username}</p>
          <p className="truncate text-xs text-muted">{other.title ?? "สมาชิก"} · {conv.teams.join(", ")}</p>
        </div>
        <span className="hidden items-center gap-1.5 text-xs text-muted sm:flex"><Lock className="size-3.5" aria-hidden />เห็นแค่คุณสองคน</span>
      </header>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 py-5" aria-live="polite" aria-label={`ข้อความกับ ${other.username}`}>
        {!messages.length && (
          <div className="grid h-full place-items-center text-center">
            <div>
              <div className="mx-auto mb-3 w-fit"><Avatar user={other} size={64} /></div>
              <p className="font-semibold">เริ่มคุยกับ {other.username}</p>
              <p className="mt-1 text-sm text-muted">ข้อความในแชทนี้เห็นแค่คุณสองคน</p>
            </div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {messages.map((m, i) => {
            const mine = m.sender_id === me!.id;
            const prev = messages[i - 1];
            const newDay = !prev || !sameDay(new Date(prev.created_at), new Date(m.created_at));
            const grouped = !newDay && prev?.sender_id === m.sender_id;
            return (
              <motion.div key={m.id} layout="position" initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 32 }}>
                {newDay && (
                  <div className="my-4 flex items-center gap-3 text-[11px] text-muted">
                    <span className="h-px flex-1 bg-line" />{dayLabel(m.created_at)}<span className="h-px flex-1 bg-line" />
                  </div>
                )}
                <div className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start", grouped ? "mt-1" : "mt-3")}>
                  {!mine && <span className={cn(grouped && "invisible")}><Avatar user={other} size={28} /></span>}
                  <div className={cn("max-w-[78%] sm:max-w-[65%]")}>
                    <p className={cn("whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-relaxed",
                      mine ? "rounded-br-md bg-brand text-[#0c1a12]" : "rounded-bl-md bg-panel-2 text-text")}>
                      {m.body}
                    </p>
                    <p className={cn("mt-1 flex items-center gap-1 text-[11px] text-muted", mine && "justify-end")}>
                      {time(m.created_at)}
                      {mine && m.id === lastMine?.id && (m.read_at
                        ? <><CheckCheck className="size-3.5 text-brand-fg" aria-hidden />อ่านแล้ว</>
                        : <><Check className="size-3.5" aria-hidden />ส่งแล้ว</>)}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2 border-t border-line p-3">
        <label htmlFor="msg" className="sr-only">พิมพ์ข้อความถึง {other.username}</label>
        <textarea id="msg" ref={input} rows={1} value={text} maxLength={2000}
          onChange={(e) => { setText(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`; }}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter adds a line. Skip while an IME (e.g. Thai input) is composing.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
          }}
          placeholder={`ส่งข้อความถึง ${other.username}…`}
          className="max-h-36 min-h-11 flex-1 resize-none rounded-xl border border-line bg-base px-3.5 py-2.5 text-[15px] outline-none transition focus:border-brand/60" />
        <motion.button type="submit" disabled={!text.trim()} whileTap={{ scale: 0.92 }} aria-label="ส่งข้อความ"
          className="btn-glow grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-brand text-[#0c1a12] transition disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none">
          <SendHorizontal className="size-5" />
        </motion.button>
      </form>
    </div>
  );
}

function ChatView() {
  const params = useSearchParams();
  const router = useRouter();
  const { me, refresh } = useStore();
  const convs = useConversations();
  const online = isOnServer(me?.id ?? null);

  // shortcut: new messages are fetched every 10 s while this page is open; switch to Supabase Realtime when that feels slow.
  useEffect(() => {
    if (!online) return;
    const t = setInterval(() => { if (!document.hidden) refresh(); }, 10_000);
    return () => clearInterval(t);
  }, [online, refresh]);

  const activeId = params.get("u");
  const active = convs.find((c) => c.user.id === activeId);

  // On desktop, open the most recent conversation when none is chosen.
  useEffect(() => {
    if (!activeId && convs[0]?.last && window.matchMedia("(min-width: 1024px)").matches) router.replace(`/chat?u=${convs[0].user.id}`, { scroll: false });
  }, [activeId, convs, router]);

  return (
    <div className="grid h-[calc(100dvh-178px)] min-h-[420px] overflow-hidden rounded-2xl border border-line bg-panel lg:h-[calc(100dvh-112px)] lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className={cn("min-h-0 border-line lg:block lg:border-r", activeId ? "hidden" : "block")}>
        <ConversationList items={convs} activeId={activeId} />
      </aside>
      <section className={cn("min-h-0", activeId ? "block" : "hidden lg:block")}>
        {active ? <Thread key={active.user.id} conv={active} /> : (
          <div className="grid h-full place-items-center p-6">
            <EmptyState icon={activeId ? <Lock className="size-6" /> : <MessageCircle className="size-6" />}
              title={activeId ? "แชทกับคนนี้ไม่ได้" : "เลือกคนที่จะคุยด้วย"}
              text={activeId ? "แชทส่วนตัวใช้ได้เฉพาะกับคนที่อยู่ทีมเดียวกับคุณ" : "คุยแบบส่วนตัวกับเพื่อนในทีมได้ ข้อความเห็นแค่คุณสองคน"} />
          </div>
        )}
      </section>
    </div>
  );
}

export default function ChatPage() {
  return <Suspense><ChatView /></Suspense>;
}
