"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, CheckCheck, FolderKanban, Lock, MessageCircle, Search, SendHorizontal, Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/providers";
import { Avatar, EmptyState } from "@/components/ui";
import { isOnServer, unreadInProject, useStore } from "@/lib/store";
import type { DirectMessage, Profile, ProjectMessage } from "@/lib/types";
import { cn, sameDay } from "@/lib/utils";

const FORMER = "อดีตสมาชิก"; // someone who left the team: their profile is no longer visible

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

/** One chat: the group of a project, or a private chat with one person. */
interface Room {
  id: string;
  href: string;
  name: string;
  user?: Profile; // private chats only
  about: string; // second line of the header
  hint: string; // shown in the list while there are no messages
  messages: (ProjectMessage | DirectMessage)[];
  unread: number;
}

interface Section {
  id: string;
  name: string;
  rooms: Room[];
}

/** A section per project: its group chat first, then a private chat with each person in it. The same person is the same chat in every project. */
function useSections(): Section[] {
  const { db, me } = useStore();
  return useMemo(() => {
    if (!me) return [];
    const membersOf = (teamId: string) => db.team_members.filter((m) => m.team_id === teamId).map((m) => m.user_id);
    const myTeams = db.teams.filter((t) => membersOf(t.id).includes(me.id));

    const people = (ids: string[], section?: string) => db.profiles
      .filter((p) => p.id !== me.id && ids.includes(p.id))
      .map((user): Room => {
        const messages = db.messages.filter((m) => (m.sender_id === me.id && m.recipient_id === user.id) || (m.sender_id === user.id && m.recipient_id === me.id));
        return {
          id: user.id, user, messages, name: user.username,
          href: `/chat?${section ? `p=${section}&` : ""}u=${user.id}`,
          about: `${user.title ?? "สมาชิก"} · ${myTeams.filter((t) => membersOf(t.id).includes(user.id)).map((t) => t.name).join(", ")}`,
          hint: user.title ?? "เริ่มคุยกันได้เลย",
          unread: messages.filter((m) => m.recipient_id === me.id && !m.read_at).length,
        };
      })
      // Most recent chat first; people you have never messaged go last, by name.
      .sort((a, b) => lastAt(b).localeCompare(lastAt(a)) || a.name.localeCompare(b.name));

    const sections = db.projects.flatMap((project): Section[] => {
      const team = myTeams.find((t) => t.id === project.team_id);
      if (!team) return [];
      const ids = membersOf(team.id);
      const group: Room = {
        id: project.id, name: "แชทกลุ่ม", href: `/chat?p=${project.id}`,
        about: `${project.name} · ${ids.length} คน`,
        hint: "คุยกับทุกคนในโปรเจกต์",
        messages: db.project_messages.filter((m) => m.project_id === project.id),
        unread: unreadInProject(db, project.id, me.id).length,
      };
      return [{ id: project.id, name: project.name, rooms: [group, ...people(ids, project.id)] }];
    });

    // Teammates from teams without a project still need a place in the list.
    const listed = new Set(sections.flatMap((s) => s.rooms.map((r) => r.id)));
    const rest = people(myTeams.flatMap((t) => membersOf(t.id)).filter((id) => !listed.has(id)));
    return rest.length ? [...sections, { id: "", name: "เพื่อนในทีมที่ยังไม่มีโปรเจกต์", rooms: rest }] : sections;
  }, [db, me]);
}
const lastAt = (room: Room) => room.messages.at(-1)?.created_at ?? "";

function GroupIcon({ size }: { size: number }) {
  return <span style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-full bg-brand/15 text-brand-fg"><Users className="size-1/2" aria-hidden /></span>;
}

function RoomLink({ room, active }: { room: Room; active: boolean }) {
  const { db, me } = useStore();
  const last = room.messages.at(-1);
  const sender = !last ? "" : last.sender_id === me?.id ? "คุณ: " : room.user ? "" : `${db.profiles.find((p) => p.id === last.sender_id)?.username ?? FORMER}: `;
  return (
    <Link href={room.href} aria-current={active ? "page" : undefined}
      className={cn("relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition", active ? "bg-brand/10" : "hover:bg-panel-2")}>
      {active && <motion.span layoutId="chat-active" className="absolute inset-y-2 left-0 w-1 rounded-full bg-brand" />}
      {room.user ? <Avatar user={room.user} size={38} /> : <GroupIcon size={38} />}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className={cn("truncate text-sm", room.unread ? "font-bold" : "font-semibold")}>{room.name}</span>
          {last && <span className={cn("shrink-0 text-[11px]", room.unread ? "text-brand-fg" : "text-muted")}>{listTime(last.created_at)}</span>}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={cn("truncate text-xs", room.unread ? "text-text" : "text-muted")}>{last ? sender + last.body : room.hint}</span>
          {room.unread > 0 && <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-bold leading-5 text-[#0c1a12]">{room.unread}</span>}
        </div>
      </div>
    </Link>
  );
}

function RoomList({ sections, active }: { sections: Section[]; active?: Room }) {
  const [q, setQ] = useState("");
  const wanted = q.trim().toLowerCase();
  const shown = sections
    .map((s) => (s.name.toLowerCase().includes(wanted) ? s : { ...s, rooms: s.rooms.filter((r) => r.name.toLowerCase().includes(wanted)) }))
    .filter((s) => s.rooms.length);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-line p-4">
        <h1 className="mb-3 text-xl font-bold">แชท</h1>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <label htmlFor="chat-q" className="sr-only">ค้นหาโปรเจกต์หรือชื่อคน</label>
          <input id="chat-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาโปรเจกต์หรือชื่อคน"
            className="min-h-10 w-full rounded-xl border border-line bg-base pl-9 pr-3 text-sm outline-none transition focus:border-brand/60" />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {shown.map((s) => (
          <section key={s.id} aria-label={s.name} className="mb-3">
            <h2 className="flex items-center gap-2 px-3 pb-1 pt-2 text-xs font-semibold text-muted"><FolderKanban className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{s.name}</span></h2>
            <ul>{s.rooms.map((r) => <li key={r.id}><RoomLink room={r} active={r.href === active?.href} /></li>)}</ul>
          </section>
        ))}
        {!shown.length && <p className="px-3 py-6 text-center text-sm text-muted">{sections.length ? "ไม่พบโปรเจกต์หรือชื่อนี้" : "เข้าร่วมทีมก่อน แล้วจะคุยกับเพื่อนในทีมได้"}</p>}
      </div>
    </div>
  );
}

function Thread({ room }: { room: Room }) {
  const { db, me, act } = useStore();
  const toast = useToast();
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const { id, user, messages, unread } = room;
  const audience = user ? "เห็นแค่คุณสองคน" : "ทุกคนในทีมของโปรเจกต์เห็น";

  // Opening a chat (or receiving a message while it is open) marks it as read.
  const readAt = lastAt(room);
  useEffect(() => {
    if (unread) act(user ? { type: "markRead", from: id } : { type: "readProject", projectId: id, readAt });
  }, [unread, user, id, readAt, act]);

  // Keep the newest message in view.
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, id]);

  useEffect(() => { input.current?.focus(); }, [id]);

  const send = () => {
    const body = text.trim();
    if (!body) return;
    act(user ? { type: "sendMessage", to: id, body } : { type: "sendProjectMessage", projectId: id, body }).then((problem) => {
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
        {user ? <Avatar user={user} size={40} /> : <GroupIcon size={40} />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{room.name}</p>
          <p className="truncate text-xs text-muted">{room.about}</p>
        </div>
        <span className="hidden items-center gap-1.5 text-xs text-muted sm:flex">{user ? <Lock className="size-3.5" aria-hidden /> : <Users className="size-3.5" aria-hidden />}{audience}</span>
      </header>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 py-5" aria-live="polite" aria-label={`ข้อความใน ${room.name}`}>
        {!messages.length && (
          <div className="grid h-full place-items-center text-center">
            <div>
              <div className="mx-auto mb-3 w-fit">{user ? <Avatar user={user} size={64} /> : <GroupIcon size={64} />}</div>
              <p className="font-semibold">{user ? `เริ่มคุยกับ ${room.name}` : "ยังไม่มีข้อความในกลุ่ม"}</p>
              <p className="mt-1 text-sm text-muted">ข้อความในแชทนี้{audience}</p>
            </div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {messages.map((m, i) => {
            const mine = m.sender_id === me!.id;
            const prev = messages[i - 1];
            const newDay = !prev || !sameDay(new Date(prev.created_at), new Date(m.created_at));
            const sender = db.profiles.find((p) => p.id === m.sender_id);
            const grouped = !newDay && prev?.sender_id === m.sender_id;
            return (
              <motion.div key={m.id} layout="position" initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 32 }}>
                {newDay && (
                  <div className="my-4 flex items-center gap-3 text-[11px] text-muted">
                    <span className="h-px flex-1 bg-line" />{dayLabel(m.created_at)}<span className="h-px flex-1 bg-line" />
                  </div>
                )}
                <div className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start", grouped ? "mt-1" : "mt-3")}>
                  {!mine && <span className={cn(grouped && "invisible")}><Avatar user={sender} size={28} /></span>}
                  <div className={cn("max-w-[78%] sm:max-w-[65%]")}>
                    {!user && !mine && !grouped && <p className="mb-1 ml-1 text-xs font-medium text-muted">{sender?.username ?? FORMER}</p>}
                    <p className={cn("whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-relaxed",
                      mine ? "rounded-br-md bg-brand text-[#0c1a12]" : "rounded-bl-md bg-panel-2 text-text")}>
                      {m.body}
                    </p>
                    <p className={cn("mt-1 flex items-center gap-1 text-[11px] text-muted", mine && "justify-end")}>
                      {time(m.created_at)}
                      {mine && m.id === lastMine?.id && ("read_at" in m && m.read_at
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
        <label htmlFor="msg" className="sr-only">พิมพ์ข้อความใน {room.name}</label>
        <textarea id="msg" ref={input} rows={1} value={text} maxLength={2000}
          onChange={(e) => { setText(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`; }}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter adds a line. Skip while an IME (e.g. Thai input) is composing.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
          }}
          placeholder={user ? `ส่งข้อความถึง ${room.name}…` : "ส่งข้อความถึงทุกคน…"}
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
  const sections = useSections();
  const online = isOnServer(me?.id ?? null);

  // shortcut: new messages are fetched every 10 s while this page is open; switch to Supabase Realtime when that feels slow.
  useEffect(() => {
    if (!online) return;
    const t = setInterval(() => { if (!document.hidden) refresh(); }, 10_000);
    return () => clearInterval(t);
  }, [online, refresh]);

  const p = params.get("p"), u = params.get("u");
  const chosen = p || u;
  const rooms = sections.flatMap((s) => s.rooms);
  const active = u ? rooms.find((r) => r.href === `/chat?p=${p}&u=${u}`) ?? rooms.find((r) => r.id === u) : rooms.find((r) => r.id === p);

  // On desktop, open the most recent chat when none is chosen.
  const newest = rooms.reduce<Room | null>((a, b) => (lastAt(b) > (a ? lastAt(a) : "") ? b : a), null)?.href;
  useEffect(() => {
    if (!chosen && newest && window.matchMedia("(min-width: 1024px)").matches) router.replace(newest, { scroll: false });
  }, [chosen, newest, router]);

  return (
    <div className="grid h-[calc(100dvh-178px)] min-h-[420px] grid-cols-1 overflow-hidden rounded-2xl border border-line bg-panel lg:h-[calc(100dvh-112px)] lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className={cn("min-h-0 border-line lg:block lg:border-r", chosen ? "hidden" : "block")}>
        <RoomList sections={sections} active={active} />
      </aside>
      <section className={cn("min-h-0", chosen ? "block" : "hidden lg:block")}>
        {active ? <Thread key={active.id} room={active} /> : (
          <div className="grid h-full place-items-center p-6">
            <EmptyState icon={chosen ? <Lock className="size-6" /> : <MessageCircle className="size-6" />}
              title={chosen ? "เปิดแชทนี้ไม่ได้" : "เลือกแชทที่จะคุย"}
              text={chosen ? "โปรเจกต์อาจถูกลบ หรือคุณไม่ได้อยู่ทีมเดียวกันแล้ว" : "คุยกับทุกคนในแชทกลุ่มของโปรเจกต์ หรือคุยส่วนตัวกับแต่ละคน"} />
          </div>
        )}
      </section>
    </div>
  );
}

export default function ChatPage() {
  return <Suspense><ChatView /></Suspense>;
}
