"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from "react";
import { createSeed, DEMO_USER_ID } from "./seed";
import type { ActivityAction, Attachment, DB, Priority, Role, Submission, Task, TaskStatus } from "./types";

/*
  Local "backend" for the demo.
  - State shape = the database tables (see types.ts / supabase/schema.sql).
  - Every mutation goes through one reducer, checks permissions first (the same
    rules the Supabase RLS policies enforce), and writes an activity_log row.
  - Persisted to localStorage so the demo survives refreshes without a server.
*/

const STORAGE_KEY = "devcrew:v5"; // bumped when the seed data shape changes

interface State {
  db: DB;
  userId: string | null;
  hydrated: boolean;
}

type Action =
  | { type: "hydrate"; state: Omit<State, "hydrated"> }
  | { type: "login"; userId: string }
  | { type: "register"; username: string; email: string }
  | { type: "logout" }
  | { type: "reset" }
  | { type: "updateProfile"; username: string; title: string; color: string }
  | { type: "createTeam"; name: string; description: string }
  | { type: "inviteMember"; teamId: string; email: string }
  | { type: "setRole"; teamId: string; userId: string; role: Role }
  | { type: "createProject"; teamId: string; name: string; description: string; deadline: string }
  | { type: "createTask"; projectId: string; title: string; description: string; priority: Priority; due_date: string; assignee_id: string | null; status?: TaskStatus }
  | { type: "moveTask"; taskId: string; status: TaskStatus }
  | { type: "updateTask"; taskId: string; patch: Partial<Pick<Task, "assignee_id" | "priority" | "due_date" | "title" | "description">> }
  | { type: "deleteTask"; taskId: string }
  | { type: "deleteProject"; projectId: string }
  | { type: "deleteTeam"; teamId: string }
  | { type: "comment"; taskId: string; content: string }
  | { type: "submitWork"; taskId: string; note: string; links: string[]; files: Attachment[] }
  | { type: "withdrawSubmission"; submissionId: string }
  | { type: "startReview"; submissionId: string }
  | { type: "reviewSubmission"; submissionId: string; decision: "approve" | "revise"; feedback: string }
  | { type: "sendMessage"; to: string; body: string }
  | { type: "markRead"; from: string };

const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();
const PALETTE = ["#86efac", "#c4b5fd", "#fdba74", "#7dd3fc", "#f9a8d4"];

export function roleIn(db: DB, teamId: string, userId: string | null): Role | null {
  return db.team_members.find((m) => m.team_id === teamId && m.user_id === userId)?.role ?? null;
}
/** You can only open a private chat with someone you share at least one team with. */
export function sharesTeam(db: DB, a: string, b: string) {
  if (a === b) return false;
  const mine = new Set(db.team_members.filter((m) => m.user_id === a).map((m) => m.team_id));
  return db.team_members.some((m) => m.user_id === b && mine.has(m.team_id));
}
const canManage = (role: Role | null) => role === "owner" || role === "admin";

/* ---------- Review workflow rules (mirrored by the SQL functions in schema.sql) ---------- */

export function latestSubmission(db: DB, taskId: string): Submission | undefined {
  return db.submissions.filter((s) => s.task_id === taskId).sort((a, b) => b.version - a.version)[0];
}

function teamIdOfTask(db: DB, task: Task) {
  return db.projects.find((p) => p.id === task.project_id)?.team_id;
}

/** The assignee sends the work (anyone in the team if nobody is assigned yet). */
export function canSubmit(db: DB, task: Task, userId: string | null) {
  const teamId = teamIdOfTask(db, task);
  if (!userId || !teamId || !roleIn(db, teamId, userId)) return false;
  return (task.status === "todo" || task.status === "doing") && (task.assignee_id === null || task.assignee_id === userId);
}

/** Team owner/admin reviews, but never their own submission. */
export function canReview(db: DB, sub: Submission | undefined, userId: string | null) {
  if (!sub || !userId || sub.submitter_id === userId) return false;
  if (sub.status !== "submitted" && sub.status !== "in_review") return false;
  const task = db.tasks.find((t) => t.id === sub.task_id);
  const teamId = task && teamIdOfTask(db, task);
  return !!teamId && canManage(roleIn(db, teamId, userId));
}

/**
 * Why a plain status change is not allowed, or null if it is.
 * "รอรีวิว" and "เสร็จสิ้น" can only be reached through submit / approve.
 */
export function moveBlockReason(db: DB, task: Task, to: TaskStatus, userId: string | null): string | null {
  const teamId = teamIdOfTask(db, task);
  if (!teamId || !roleIn(db, teamId, userId)) return "คุณไม่ได้อยู่ในทีมนี้";
  if (task.status === to) return null;
  if (task.status === "review") return "งานนี้รอรีวิวอยู่ เปิดงานเพื่อรีวิว หรือยกเลิกการส่ง";
  if (to === "review") return "ต้องกด “ส่งงานให้รีวิว” พร้อมแนบงานก่อน";
  if (to === "done") return "งานจะเสร็จเมื่อหัวหน้าทีมอนุมัติผลงานแล้วเท่านั้น";
  if (task.status === "done" && !canManage(roleIn(db, teamId, userId))) return "เฉพาะเจ้าของทีมหรือแอดมินที่เปิดงานที่เสร็จแล้วอีกครั้งได้";
  return null;
}

function log(db: DB, teamId: string, actor: string, action: ActivityAction, target: string, meta?: string): DB {
  return {
    ...db,
    activity_logs: [{ id: uid(), team_id: teamId, actor_id: actor, action, target, meta, created_at: now() }, ...db.activity_logs],
  };
}

function teamOfTask(db: DB, taskId: string) {
  const task = db.tasks.find((t) => t.id === taskId);
  const project = task && db.projects.find((p) => p.id === task.project_id);
  return { task, teamId: project?.team_id };
}

function reducer(state: State, action: Action): State {
  const { db, userId: me } = state;
  switch (action.type) {
    case "hydrate":
      return { ...action.state, hydrated: true };
    case "login":
      return { ...state, userId: action.userId };
    case "logout":
      return { ...state, userId: null };
    case "reset":
      return { db: createSeed(), userId: DEMO_USER_ID, hydrated: true };
    case "register": {
      const id = uid();
      const profile = { id, username: action.username, email: action.email, color: PALETTE[db.profiles.length % PALETTE.length] };
      return { ...state, userId: id, db: { ...db, profiles: [...db.profiles, profile] } };
    }
  }

  // Everything below requires a signed-in user.
  if (!me) return state;

  switch (action.type) {
    case "updateProfile":
      return {
        ...state,
        db: { ...db, profiles: db.profiles.map((p) => (p.id === me ? { ...p, username: action.username, title: action.title || undefined, color: action.color } : p)) },
      };

    case "createTeam": {
      const team = { id: uid(), name: action.name, description: action.description, owner_id: me, created_at: now() };
      const next: DB = { ...db, teams: [...db.teams, team], team_members: [...db.team_members, { id: uid(), team_id: team.id, user_id: me, role: "owner" }] };
      return { ...state, db: log(next, team.id, me, "created_team", team.name) };
    }

    case "inviteMember": {
      if (!canManage(roleIn(db, action.teamId, me))) return state;
      const user = db.profiles.find((p) => p.email.toLowerCase() === action.email.toLowerCase());
      if (!user || roleIn(db, action.teamId, user.id)) return state;
      const team = db.teams.find((t) => t.id === action.teamId)!;
      const next: DB = { ...db, team_members: [...db.team_members, { id: uid(), team_id: action.teamId, user_id: user.id, role: "member" }] };
      return { ...state, db: log(next, action.teamId, user.id, "joined_team", team.name) };
    }

    case "setRole": {
      // Only the owner can change roles, and the owner role can't be reassigned here.
      if (roleIn(db, action.teamId, me) !== "owner" || action.role === "owner") return state;
      return {
        ...state,
        db: { ...db, team_members: db.team_members.map((m) => (m.team_id === action.teamId && m.user_id === action.userId && m.role !== "owner" ? { ...m, role: action.role } : m)) },
      };
    }

    case "createProject": {
      if (!canManage(roleIn(db, action.teamId, me))) return state;
      const project = { id: uid(), team_id: action.teamId, name: action.name, description: action.description, status: "active" as const, deadline: new Date(action.deadline + "T12:00:00").toISOString() };
      return { ...state, db: log({ ...db, projects: [...db.projects, project] }, action.teamId, me, "created_project", project.name) };
    }

    case "createTask": {
      const project = db.projects.find((p) => p.id === action.projectId);
      if (!project || !roleIn(db, project.team_id, me)) return state;
      const task: Task = {
        id: uid(), project_id: action.projectId, assignee_id: action.assignee_id, title: action.title, description: action.description,
        status: action.status ?? "todo", priority: action.priority, due_date: new Date(action.due_date + "T12:00:00").toISOString(), created_at: now(),
      };
      return { ...state, db: log({ ...db, tasks: [...db.tasks, task] }, project.team_id, me, "created_task", task.title) };
    }

    case "moveTask": {
      const { task, teamId } = teamOfTask(db, action.taskId);
      if (!task || !teamId || task.status === action.status || moveBlockReason(db, task, action.status, me)) return state;
      const completed_at = action.status === "done" ? now() : null;
      const next = { ...db, tasks: db.tasks.map((t) => (t.id === task.id ? { ...t, status: action.status, completed_at } : t)) };
      return { ...state, db: log(next, teamId, me, "moved_task", task.title, action.status) };
    }

    case "updateTask": {
      const { task, teamId } = teamOfTask(db, action.taskId);
      if (!task || !teamId || !roleIn(db, teamId, me)) return state;
      return { ...state, db: { ...db, tasks: db.tasks.map((t) => (t.id === task.id ? { ...t, ...action.patch } : t)) } };
    }

    case "deleteTask": {
      const { task, teamId } = teamOfTask(db, action.taskId);
      if (!task || !teamId || !canManage(roleIn(db, teamId, me))) return state;
      const next = { ...db, tasks: db.tasks.filter((t) => t.id !== task.id), comments: db.comments.filter((c) => c.task_id !== task.id), submissions: db.submissions.filter((x) => x.task_id !== task.id) };
      return { ...state, db: log(next, teamId, me, "deleted_task", task.title) };
    }

    // Deleting cascades the same way the foreign keys do in schema.sql (on delete cascade).
    case "deleteProject": {
      const project = db.projects.find((p) => p.id === action.projectId);
      if (!project || !canManage(roleIn(db, project.team_id, me))) return state;
      const taskIds = new Set(db.tasks.filter((t) => t.project_id === project.id).map((t) => t.id));
      const next: DB = {
        ...db,
        projects: db.projects.filter((p) => p.id !== project.id),
        tasks: db.tasks.filter((t) => !taskIds.has(t.id)),
        comments: db.comments.filter((c) => !taskIds.has(c.task_id)),
        submissions: db.submissions.filter((x) => !taskIds.has(x.task_id)),
      };
      return { ...state, db: log(next, project.team_id, me, "deleted_project", project.name) };
    }

    case "deleteTeam": {
      // Only the owner can delete a team (same as the "teams delete" RLS policy).
      if (roleIn(db, action.teamId, me) !== "owner") return state;
      const projectIds = new Set(db.projects.filter((p) => p.team_id === action.teamId).map((p) => p.id));
      const taskIds = new Set(db.tasks.filter((t) => projectIds.has(t.project_id)).map((t) => t.id));
      return {
        ...state,
        db: {
          ...db,
          teams: db.teams.filter((t) => t.id !== action.teamId),
          team_members: db.team_members.filter((m) => m.team_id !== action.teamId),
          projects: db.projects.filter((p) => !projectIds.has(p.id)),
          tasks: db.tasks.filter((t) => !taskIds.has(t.id)),
          comments: db.comments.filter((c) => !taskIds.has(c.task_id)),
          submissions: db.submissions.filter((x) => !taskIds.has(x.task_id)),
          activity_logs: db.activity_logs.filter((a) => a.team_id !== action.teamId),
        },
      };
    }

    case "comment": {
      const { task, teamId } = teamOfTask(db, action.taskId);
      if (!task || !teamId || !roleIn(db, teamId, me)) return state;
      const next = { ...db, comments: [...db.comments, { id: uid(), task_id: task.id, user_id: me, content: action.content, created_at: now() }] };
      return { ...state, db: log(next, teamId, me, "commented", task.title) };
    }

    case "submitWork": {
      const { task, teamId } = teamOfTask(db, action.taskId);
      if (!task || !teamId || !canSubmit(db, task, me)) return state;
      const note = action.note.trim();
      if (note.length < 5 || action.links.length > 5 || action.files.length > 5 || (!action.links.length && !action.files.length)) return state;
      const version = (latestSubmission(db, task.id)?.version ?? 0) + 1;
      const sub: Submission = {
        id: uid(), task_id: task.id, submitter_id: me, version, note, links: action.links, files: action.files,
        status: "submitted", created_at: now(), reviewer_id: null, reviewed_at: null, feedback: "",
      };
      const next: DB = {
        ...db,
        submissions: [...db.submissions, sub],
        tasks: db.tasks.map((t) => (t.id === task.id ? { ...t, status: "review", assignee_id: t.assignee_id ?? me } : t)),
      };
      return { ...state, db: log(next, teamId, me, "submitted_work", task.title, String(version)) };
    }

    case "withdrawSubmission": {
      // The sender can pull a submission back only before anyone has started reviewing it.
      const sub = db.submissions.find((x) => x.id === action.submissionId);
      if (!sub || sub.submitter_id !== me || sub.status !== "submitted") return state;
      return {
        ...state,
        db: {
          ...db,
          submissions: db.submissions.filter((x) => x.id !== sub.id),
          tasks: db.tasks.map((t) => (t.id === sub.task_id ? { ...t, status: "doing" } : t)),
        },
      };
    }

    case "startReview": {
      const sub = db.submissions.find((x) => x.id === action.submissionId);
      if (!sub || sub.status !== "submitted" || !canReview(db, sub, me)) return state;
      return { ...state, db: { ...db, submissions: db.submissions.map((x) => (x.id === sub.id ? { ...x, status: "in_review", reviewer_id: me } : x)) } };
    }

    case "reviewSubmission": {
      const sub = db.submissions.find((x) => x.id === action.submissionId);
      const { task, teamId } = sub ? teamOfTask(db, sub.task_id) : { task: undefined, teamId: undefined };
      if (!sub || !task || !teamId || !canReview(db, sub, me)) return state;
      const feedback = action.feedback.trim();
      const approve = action.decision === "approve";
      if (!approve && feedback.length < 5) return state; // a revision request must say what to fix
      const t = now();
      const next: DB = {
        ...db,
        submissions: db.submissions.map((x) => (x.id === sub.id ? { ...x, status: approve ? "approved" : "revision_requested", reviewer_id: me, reviewed_at: t, feedback } : x)),
        tasks: db.tasks.map((x) => (x.id === task.id ? { ...x, status: approve ? "done" : "doing", completed_at: approve ? t : null } : x)),
      };
      return { ...state, db: log(next, teamId, me, approve ? "approved_work" : "requested_revision", task.title, String(sub.version)) };
    }

    // Private messages are not written to the team activity log: they are not team business.
    case "sendMessage": {
      const body = action.body.trim();
      if (!body || body.length > 2000 || !sharesTeam(db, me, action.to)) return state;
      const msg = { id: uid(), sender_id: me, recipient_id: action.to, body, created_at: now(), read_at: null };
      return { ...state, db: { ...db, messages: [...db.messages, msg] } };
    }

    case "markRead": {
      if (!db.messages.some((m) => m.sender_id === action.from && m.recipient_id === me && !m.read_at)) return state;
      const t = now();
      return { ...state, db: { ...db, messages: db.messages.map((m) => (m.sender_id === action.from && m.recipient_id === me && !m.read_at ? { ...m, read_at: t } : m)) } };
    }
  }
  return state;
}

interface Store {
  db: DB;
  me: DB["profiles"][number] | null;
  hydrated: boolean;
  dispatch: React.Dispatch<Action>;
  /** Teams the signed-in user belongs to — the same filter RLS applies server-side. */
  myTeamIds: string[];
  roleIn: (teamId: string) => Role | null;
  /** Unread private messages sent to me. */
  unreadCount: number;
  /** Submissions waiting for me to review. */
  reviewQueue: Submission[];
}

const StoreContext = createContext<Store | null>(null);

const EMPTY_DB: DB = { profiles: [], teams: [], team_members: [], projects: [], tasks: [], comments: [], activity_logs: [], messages: [], submissions: [] };

export function StoreProvider({ children }: { children: React.ReactNode }) {
  // Start empty; the seed (which depends on "today") is created in the browser only.
  const [state, dispatch] = useReducer(reducer, { db: EMPTY_DB, userId: null, hydrated: false });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      dispatch({ type: "hydrate", state: raw ? JSON.parse(raw) : { db: createSeed(), userId: null } });
    } catch {
      dispatch({ type: "hydrate", state: { db: createSeed(), userId: null } });
    }
  }, []);

  useEffect(() => {
    if (state.hydrated) localStorage.setItem(STORAGE_KEY, JSON.stringify({ db: state.db, userId: state.userId }));
  }, [state]);

  const me = state.db.profiles.find((p) => p.id === state.userId) ?? null;
  const myTeamIds = useMemo(
    () => state.db.team_members.filter((m) => m.user_id === state.userId).map((m) => m.team_id),
    [state.db.team_members, state.userId],
  );
  const reviewQueue = useMemo(
    () => state.db.submissions.filter((x) => canReview(state.db, x, state.userId) && latestSubmission(state.db, x.task_id)?.id === x.id),
    [state.db, state.userId],
  );
  const unreadCount = state.db.messages.filter((m) => m.recipient_id === state.userId && !m.read_at).length;
  const role = useCallback((teamId: string) => roleIn(state.db, teamId, state.userId), [state.db, state.userId]);

  return (
    <StoreContext.Provider value={{ db: state.db, me, hydrated: state.hydrated, dispatch, myTeamIds, roleIn: role, unreadCount, reviewQueue }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

export { DEMO_USER_ID };
