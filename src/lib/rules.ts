// The .ts extension lets Node run this file directly in the tests.
import { createSeed, DEMO_USER_ID } from "./seed.ts";
import type { ActivityAction, Attachment, DB, DirectMessage, Priority, ProjectMessage, Role, Submission, Task, TaskStatus } from "./types";

/*
  Local "backend" for the demo.
  - State shape = the database tables (see types.ts / supabase/schema.sql).
  - Every mutation goes through one reducer, checks permissions first (the same
    rules the Supabase RLS policies enforce), and writes an activity_log row.
  - Pure functions only; store.tsx connects them to React and localStorage.
*/

export interface State {
  db: DB;
  userId: string | null;
  hydrated: boolean;
}

export type Action =
  | { type: "hydrate"; state: Omit<State, "hydrated"> }
  | { type: "login"; userId: string }
  | { type: "signIn"; userId: string; account: DB }
  | { type: "syncAccount"; userId: string; account: DB }
  | { type: "logout" }
  | { type: "sessionEnded" }
  | { type: "reset" }
  | { type: "updateProfile"; username: string; title: string; color: string; avatar_url?: string }
  | { type: "createTeam"; name: string; description: string }
  | { type: "joinTeam"; code: string }
  | { type: "resetInviteCode"; teamId: string }
  | { type: "inviteMember"; teamId: string; email: string }
  | { type: "setRole"; teamId: string; userId: string; role: Role }
  | { type: "removeMember"; teamId: string; userId: string } // yourself = leave the team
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
  | { type: "sendMessage"; to: string; body: string; id?: string }
  | { type: "markRead"; from: string }
  | { type: "sendProjectMessage"; projectId: string; body: string; id?: string }
  | { type: "messageArrived"; message: DirectMessage | ProjectMessage; sentAs?: string } // sentAs: the id it had on screen while it was being sent
  | { type: "messageFailed"; id: string }
  | { type: "readProject"; projectId: string; readAt: string }; // readAt: when the newest message I have seen was sent

export const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();

/** Accounts and teams on Supabase have a UUID; the demo data has short ids like "u1". */
export const isOnServer = (id: string | null) => id?.length === 36;

/** Same alphabet as random_invite_code() in schema.sql: no look-alikes such as O/0 and I/1. */
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b & 31]).join("");

export const teamByCode = (db: DB, code: string) => {
  const wanted = code.replace(/[^a-z0-9]/gi, "").toUpperCase();
  return db.teams.find((t) => t.invite_code === wanted);
};

/** Data saved before the demo had invite codes: add the team to join, and a code for every local team. */
function withInviteCodes(db: DB): DB {
  if (db.profiles.some((p) => p.id === "u2") && !db.teams.some((t) => t.id === "t4")) {
    const seed = createSeed();
    db = {
      ...db,
      teams: [...db.teams, ...seed.teams.filter((t) => t.id === "t4")],
      team_members: [...db.team_members, ...seed.team_members.filter((m) => m.team_id === "t4")],
      projects: [...db.projects, ...seed.projects.filter((p) => p.team_id === "t4")],
      tasks: [...db.tasks, ...seed.tasks.filter((t) => t.project_id === "p4")],
    };
  }
  return { ...db, teams: db.teams.map((t) => (t.invite_code || isOnServer(t.id) ? t : { ...t, invite_code: newCode() })) };
}

export function roleIn(db: DB, teamId: string, userId: string | null): Role | null {
  return db.team_members.find((m) => m.team_id === teamId && m.user_id === userId)?.role ?? null;
}
/** You can only open a private chat with someone you share at least one team with. */
export function sharesTeam(db: DB, a: string, b: string) {
  if (a === b) return false;
  const mine = new Set(db.team_members.filter((m) => m.user_id === a).map((m) => m.team_id));
  return db.team_members.some((m) => m.user_id === b && mine.has(m.team_id));
}
/** Messages in a project's group chat that this person has not read yet. */
export function unreadInProject(db: DB, projectId: string, userId: string | null) {
  const readAt = Date.parse(db.project_reads.find((r) => r.project_id === projectId && r.user_id === userId)?.read_at ?? "") || 0;
  return db.project_messages.filter((m) => m.project_id === projectId && m.sender_id !== userId && Date.parse(m.created_at) > readAt);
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

/** Team owner/admin reviews. Approving your own work is only allowed when the team has no other owner/admin to do it. */
export function canReview(db: DB, sub: Submission | undefined, userId: string | null) {
  if (!sub || !userId) return false;
  if (sub.status !== "submitted" && sub.status !== "in_review") return false;
  const task = db.tasks.find((t) => t.id === sub.task_id);
  const teamId = task && teamIdOfTask(db, task);
  if (!teamId || !canManage(roleIn(db, teamId, userId))) return false;
  return sub.submitter_id !== userId || !db.team_members.some((m) => m.team_id === teamId && m.user_id !== userId && canManage(m.role));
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

export function teamOfTask(db: DB, taskId: string) {
  const task = db.tasks.find((t) => t.id === taskId);
  const project = task && db.projects.find((p) => p.id === task.project_id);
  return { task, teamId: project?.team_id };
}

const NO_ROWS: DB = { profiles: [], teams: [], team_members: [], projects: [], tasks: [], comments: [], submissions: [], activity_logs: [], messages: [], project_messages: [], project_reads: [] };

/** Replaces everything that came from Supabase with these rows, and keeps what belongs to this browser. */
function withServerRows(db: DB, account: DB): DB {
  const merge = <T,>(mine: T[], fresh: T[], id: (row: T) => string) =>
    [...mine.filter((r) => !isOnServer(id(r))), ...fresh.filter((r) => isOnServer(id(r)))];
  const known = new Set(account.profiles.map((p) => p.id));
  return {
    ...db,
    // Keep profiles of people who left: their old comments still show a name.
    profiles: [...db.profiles.filter((p) => !known.has(p.id)), ...account.profiles],
    teams: merge(db.teams, account.teams, (t) => t.id),
    team_members: merge(db.team_members, account.team_members, (m) => m.team_id),
    projects: merge(db.projects, account.projects, (p) => p.id),
    tasks: merge(db.tasks, account.tasks, (t) => t.id),
    comments: merge(db.comments, account.comments, (c) => c.task_id),
    submissions: merge(db.submissions, account.submissions, (s) => s.task_id),
    activity_logs: merge(db.activity_logs, account.activity_logs, (a) => a.team_id).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    messages: merge(db.messages, account.messages, (m) => m.id),
    project_messages: merge(db.project_messages, account.project_messages, (m) => (isOnServer(m.id) ? m.project_id : m.id)), // keeps a message that is still being sent,
    project_reads: merge(db.project_reads, account.project_reads, (r) => r.project_id),
  };
}

/** Drops messages that were still being sent (a short id in a chat on the server): nobody is sending them after a reload or signing out. */
const withoutUnsent = (db: DB): DB => ({
  ...db,
  messages: db.messages.filter((m) => isOnServer(m.id) || !isOnServer(m.sender_id) || !isOnServer(m.recipient_id)),
  project_messages: db.project_messages.filter((m) => isOnServer(m.id) || !isOnServer(m.project_id)),
});

/** Leaves nothing from the server on this computer, except people who are in a team saved only here. */
function signedOut(state: State): State {
  const db = withServerRows(withoutUnsent(state.db), NO_ROWS);
  const local = new Set(db.team_members.map((m) => m.user_id));
  return { ...state, userId: null, db: { ...db, profiles: db.profiles.filter((p) => !isOnServer(p.id) || local.has(p.id)) } };
}

export function reducer(state: State, action: Action): State {
  const { db, userId: me } = state;
  switch (action.type) {
    case "hydrate": {
      // Older versions could create a task in "รอรีวิว" with nothing submitted, which nobody could move. Put those back to work.
      const { project_messages, project_reads } = createSeed();
      const saved: DB = Object.assign({ project_messages, project_reads }, action.state.db); // data saved before projects had a chat
      const tasks = saved.tasks.map((t) => (t.status === "review" && !latestSubmission(saved, t.id) ? { ...t, status: "doing" as const } : t));
      return { ...action.state, db: withInviteCodes(withoutUnsent({ ...saved, tasks })), hydrated: true };
    }
    case "login":
      return { ...state, userId: action.userId };
    case "logout":
      return signedOut(state);
    case "sessionEnded":
      return isOnServer(me) ? signedOut(state) : state;
    case "reset": {
      const seed = withInviteCodes(createSeed());
      if (!isOnServer(me)) return { db: seed, userId: DEMO_USER_ID, hydrated: true };
      return { ...state, db: { ...seed, profiles: [...seed.profiles, ...db.profiles.filter((p) => p.id === me)] } };
    }
    case "signIn":
    case "syncAccount": {
      // A background refresh that finishes after signing out must not sign the user back in.
      if (action.type === "syncAccount" && action.userId !== me) return state;
      return { ...state, userId: action.userId, db: withServerRows(db, action.account) };
    }
  }

  // Everything below requires a signed-in user.
  if (!me) return state;

  switch (action.type) {
    case "updateProfile":
      return {
        ...state,
        db: { ...db, profiles: db.profiles.map((p) => (p.id === me ? { ...p, username: action.username, title: action.title || undefined, color: action.color, avatar_url: action.avatar_url } : p)) },
      };

    case "createTeam": {
      const team = { id: uid(), name: action.name, description: action.description, owner_id: me, created_at: now(), invite_code: newCode() };
      const next: DB = { ...db, teams: [...db.teams, team], team_members: [...db.team_members, { id: uid(), team_id: team.id, user_id: me, role: "owner" }] };
      return { ...state, db: log(next, team.id, me, "created_team", team.name) };
    }

    // The next two mirror join_team() and reset_invite_code() in schema.sql.
    case "joinTeam": {
      const team = teamByCode(db, action.code);
      if (!team || roleIn(db, team.id, me)) return state;
      const next: DB = { ...db, team_members: [...db.team_members, { id: uid(), team_id: team.id, user_id: me, role: "member" }] };
      return { ...state, db: log(next, team.id, me, "joined_team", team.name) };
    }

    case "resetInviteCode":
      if (!canManage(roleIn(db, action.teamId, me))) return state;
      return { ...state, db: { ...db, teams: db.teams.map((t) => (t.id === action.teamId ? { ...t, invite_code: newCode() } : t)) } };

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

    case "removeMember": {
      // Same as the "members delete" RLS policy: owners and admins remove others, anyone may leave, the owner always stays.
      const { teamId, userId } = action;
      const role = roleIn(db, teamId, userId);
      if (!role || role === "owner" || (userId !== me && !canManage(roleIn(db, teamId, me)))) return state;
      const next = { ...db, team_members: db.team_members.filter((m) => m.team_id !== teamId || m.user_id !== userId) };
      return { ...state, db: userId === me ? next : log(next, teamId, me, "removed_member", db.profiles.find((p) => p.id === userId)!.username) };
    }

    case "createProject": {
      if (!canManage(roleIn(db, action.teamId, me))) return state;
      const project = { id: uid(), team_id: action.teamId, name: action.name, description: action.description, status: "active" as const, deadline: new Date(action.deadline + "T12:00:00").toISOString() };
      return { ...state, db: log({ ...db, projects: [...db.projects, project] }, action.teamId, me, "created_project", project.name) };
    }

    case "createTask": {
      const project = db.projects.find((p) => p.id === action.projectId);
      if (!project || !roleIn(db, project.team_id, me)) return state;
      // Review and done are only reached through submit / approve.
      if (action.status === "review" || action.status === "done") return state;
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
        project_messages: db.project_messages.filter((m) => m.project_id !== project.id),
        project_reads: db.project_reads.filter((r) => r.project_id !== project.id),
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
          project_messages: db.project_messages.filter((m) => !projectIds.has(m.project_id)),
          project_reads: db.project_reads.filter((r) => !projectIds.has(r.project_id)),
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
      const msg = { id: action.id ?? uid(), sender_id: me, recipient_id: action.to, body, created_at: now(), read_at: null };
      return { ...state, db: { ...db, messages: [...db.messages, msg] } };
    }

    case "markRead": {
      if (!db.messages.some((m) => m.sender_id === action.from && m.recipient_id === me && !m.read_at)) return state;
      const t = now();
      return { ...state, db: { ...db, messages: db.messages.map((m) => (m.sender_id === action.from && m.recipient_id === me && !m.read_at ? { ...m, read_at: t } : m)) } };
    }

    case "sendProjectMessage": {
      const body = action.body.trim();
      const project = db.projects.find((p) => p.id === action.projectId);
      if (!body || body.length > 2000 || !project || !roleIn(db, project.team_id, me)) return state;
      const msg = { id: action.id ?? uid(), project_id: project.id, sender_id: me, body, created_at: now() };
      return { ...state, db: { ...db, project_messages: [...db.project_messages, msg] } };
    }

    case "messageArrived": {
      const { message, sentAs } = action;
      const put = <T extends { id: string }>(rows: T[], row: T) => {
        // Already here: only a read receipt is news. The first copy may arrive after it.
        if (rows.some((r) => r.id === row.id)) return rows.filter((r) => r.id !== sentAs).map((r) => (r.id === row.id && "read_at" in row && row.read_at ? row : r));
        return rows.some((r) => r.id === sentAs) ? rows.map((r) => (r.id === sentAs ? row : r)) : [...rows, row];
      };
      return { ...state, db: "project_id" in message ? { ...db, project_messages: put(db.project_messages, message) } : { ...db, messages: put(db.messages, message) } };
    }

    case "messageFailed":
      return { ...state, db: { ...db, messages: db.messages.filter((m) => m.id !== action.id), project_messages: db.project_messages.filter((m) => m.id !== action.id) } };

    case "readProject": {
      const others = db.project_reads.filter((r) => r.project_id !== action.projectId || r.user_id !== me);
      return { ...state, db: { ...db, project_reads: [...others, { project_id: action.projectId, user_id: me, read_at: action.readAt }] } };
    }
  }
  return state;
}
