import assert from "node:assert/strict";
import { test } from "node:test";
import { moveBlockReason, reducer, unreadInProject, type Action, type State } from "./rules.ts";
import { createSeed } from "./seed.ts";
import type { DB, Role } from "./types.ts";
import { projectSchema, taskSchema } from "./validations.ts";

const account = (rows: Partial<DB>): DB =>
  ({ profiles: [], teams: [], team_members: [], projects: [], tasks: [], comments: [], submissions: [], activity_logs: [], messages: [], project_messages: [], project_reads: [], ...rows });

/** One team, one project. Actions run as whoever is named first. */
function setup(roles: Record<string, Role>) {
  const db: DB = {
    profiles: Object.keys(roles).map((id) => ({ id, username: id, email: `${id}@example.com`, color: "#86efac" })),
    teams: [{ id: "t", name: "Team", description: "", owner_id: "own", created_at: "" }],
    team_members: Object.entries(roles).map(([id, role]) => ({ id, team_id: "t", user_id: id, role })),
    projects: [{ id: "p", team_id: "t", name: "Project", description: "", status: "active", deadline: "" }],
    tasks: [], comments: [], activity_logs: [], messages: [], project_messages: [], project_reads: [], submissions: [],
  };
  let state: State = { db, userId: null, hydrated: true };
  const as = (userId: string, action: Action) => { state = reducer({ ...state, userId }, action); return state.db; };
  const add = (status: "todo" | "doing" | "review" | "done") =>
    as("own", { type: "createTask", projectId: "p", title: "Task", description: "", priority: "low", due_date: "2027-01-05", assignee_id: null, status });
  const submit = (userId: string) =>
    as(userId, { type: "submitWork", taskId: state.db.tasks[0].id, note: "finished", links: ["https://example.com"], files: [] });
  const approve = (userId: string) =>
    as(userId, { type: "reviewSubmission", submissionId: state.db.submissions[0].id, decision: "approve", feedback: "" });
  return { as, add, submit, approve };
}

test("a task can't be created in review or done", () => {
  const { add } = setup({ own: "owner" });
  assert.equal(add("review").tasks.length, 0);
  assert.equal(add("done").tasks.length, 0);
  assert.equal(add("todo").tasks.length, 1);
  assert.equal(add("doing").tasks.length, 2);
});

test("a task can't be moved straight to review or done", () => {
  const { add } = setup({ own: "owner" });
  const db = add("doing");
  assert.ok(moveBlockReason(db, db.tasks[0], "review", "own"));
  assert.ok(moveBlockReason(db, db.tasks[0], "done", "own"));
  assert.equal(moveBlockReason(db, db.tasks[0], "todo", "own"), null);
});

test("the only owner/admin can approve their own work", () => {
  const { add, submit, approve } = setup({ own: "owner", mem: "member" });
  add("doing");
  assert.equal(submit("own").tasks[0].status, "review");
  assert.equal(approve("own").tasks[0].status, "done");
});

test("with another admin in the team, someone else must approve", () => {
  const { add, submit, approve } = setup({ own: "owner", adm: "admin" });
  add("doing");
  submit("own");
  assert.equal(approve("own").tasks[0].status, "review");
  assert.equal(approve("adm").tasks[0].status, "done");
});

test("a member can never approve, not even their own work", () => {
  const { add, submit, approve } = setup({ own: "owner", mem: "member" });
  add("doing");
  submit("mem");
  assert.equal(approve("mem").tasks[0].status, "review");
  assert.equal(approve("own").tasks[0].status, "done");
});

test("loading repairs a task left in review with nothing submitted", () => {
  const { add, as } = setup({ own: "owner" });
  const db = add("doing");
  const broken = { ...db, tasks: [{ ...db.tasks[0], status: "review" as const }] };
  assert.equal(as("own", { type: "hydrate", state: { db: broken, userId: "own" } }).tasks[0].status, "doing");
});

test("dates must be real YYYY-MM-DD dates", () => {
  const task = { title: "Task", description: "", priority: "low", assignee_id: null };
  assert.ok(taskSchema.safeParse({ ...task, due_date: "2027-01-05" }).success);
  for (const bad of ["20261-01-05", "0002-01-05", "2027-02-30", ""]) {
    assert.equal(taskSchema.safeParse({ ...task, due_date: bad }).success, false, bad);
    assert.equal(projectSchema.safeParse({ name: "Project", description: "", deadline: bad }).success, false, bad);
  }
});

test("an ended Supabase session signs out real accounts, not the demo user", () => {
  const db = setup({ own: "owner" }).as("own", { type: "sessionEnded" });
  const id = "11111111-1111-4111-8111-111111111111";
  const real = reducer({ db, userId: null, hydrated: true }, { type: "signIn", userId: id, account: account({ profiles: [{ id, username: "Ann", email: "ann@example.com", color: "#86efac" }] }) });
  assert.equal(real.userId, id);
  assert.equal(reducer(real, { type: "reset" }).db.profiles.filter((p) => p.id === id).length, 1);
  assert.equal(reducer(real, { type: "sessionEnded" }).userId, null);
  assert.equal(reducer({ ...real, userId: "u1" }, { type: "sessionEnded" }).userId, "u1");
});

test("demo invite codes: join as a member, only managers reset, old codes stop working", () => {
  const { as } = setup({ own: "owner", mem: "member" });
  const start = as("own", { type: "hydrate", state: { db: as("own", { type: "logout" }), userId: "own" } });
  const old = start.teams[0].invite_code!;
  assert.match(old, /^[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(as("new", { type: "joinTeam", code: "wrong" }).team_members.length, 2);
  assert.equal(as("new", { type: "joinTeam", code: "" }).team_members.length, 2);
  const typed = `${old.slice(0, 4)}-${old.slice(4)}`.toLowerCase();
  assert.equal(as("new", { type: "joinTeam", code: typed }).team_members[2].role, "member");
  assert.equal(as("new", { type: "joinTeam", code: typed }).team_members.length, 3);
  assert.equal(as("mem", { type: "resetInviteCode", teamId: "t" }).teams[0].invite_code, old);
  assert.notEqual(as("own", { type: "resetInviteCode", teamId: "t" }).teams[0].invite_code, old);
  assert.equal(as("late", { type: "joinTeam", code: old }).team_members.length, 3);
});

test("demo data saved before invite codes gets the team to join, once", () => {
  const seed = createSeed();
  const saved: DB = {
    ...seed,
    teams: seed.teams.filter((t) => t.id !== "t4"),
    team_members: seed.team_members.filter((m) => m.team_id !== "t4"),
    projects: seed.projects.filter((p) => p.team_id !== "t4"),
    tasks: seed.tasks.filter((t) => t.project_id !== "p4"),
  };
  const load = (db: DB) => reducer({ db, userId: null, hydrated: false }, { type: "hydrate", state: { db, userId: "u1" } }).db;
  const once = load(saved);
  const sizes = (db: DB) => [db.teams.length, db.team_members.length, db.projects.length, db.tasks.length];
  assert.deepEqual(sizes(once), sizes(seed));
  assert.ok(once.teams.every((t) => t.invite_code));
  assert.deepEqual(load(once), once);
});

test("a refresh replaces server teams, keeps local ones, and never signs anyone in", () => {
  const [ann, gone, fresh] = ["1", "2", "3"].map((n) => `${n.repeat(8)}-1111-4111-8111-111111111111`);
  const server = (teamId: string) => account({
    profiles: [{ id: ann, username: "Ann", email: "ann@example.com", color: "#86efac" }],
    teams: [{ id: teamId, name: "Server", description: "", owner_id: ann, created_at: "" }],
    team_members: [{ id: teamId, team_id: teamId, user_id: ann, role: "owner" as const }],
  });
  const db = setup({ own: "owner" }).as("own", { type: "sessionEnded" });
  const before = reducer({ db, userId: null, hydrated: true }, { type: "signIn", userId: ann, account: server(gone) });
  const after = reducer(before, { type: "syncAccount", userId: ann, account: server(fresh) });
  assert.deepEqual(after.db.teams.map((t) => t.id), ["t", fresh]);
  assert.deepEqual(after.db.team_members.map((m) => m.team_id), ["t", fresh]);
  assert.ok(after.db.profiles.some((p) => p.id === "own"));
  const signedOut = { ...before, userId: null };
  assert.equal(reducer(signedOut, { type: "syncAccount", userId: ann, account: server(fresh) }), signedOut);
});

test("server work replaces server work only, and leaves this browser on sign-out", () => {
  const [ann, project, task] = ["1", "2", "3"].map((n) => `${n.repeat(8)}-1111-4111-8111-111111111111`);
  const { add } = setup({ own: "owner" });
  const db = add("doing");
  const mine = db.tasks[0].id;
  const row = { ...db.tasks[0], id: task, project_id: project };
  const load = (state: State, tasks: DB["tasks"]) => reducer(state, { type: "syncAccount", userId: ann, account: account({ projects: [{ ...db.projects[0], id: project }], tasks }) });
  const loaded = load({ db, userId: ann, hydrated: true }, [row]);
  assert.deepEqual(loaded.db.tasks.map((t) => t.id), [mine, task]);
  assert.deepEqual(load(loaded, [{ ...row, status: "todo" }]).db.tasks.map((t) => t.status), ["doing", "todo"]);
  // Undoing a refused change passes the whole old db as the account: local rows must not double.
  assert.deepEqual(reducer(loaded, { type: "syncAccount", userId: ann, account: loaded.db }).db.tasks.map((t) => t.id), [mine, task]);
  const out = reducer(loaded, { type: "logout" }).db;
  assert.deepEqual([out.tasks.map((t) => t.id), out.projects.map((p) => p.id)], [[mine], ["p"]]);
});

test("signing out removes private messages and teammates that came from the server", () => {
  const [ann, bob, msg] = ["1", "2", "3"].map((n) => `${n.repeat(8)}-1111-4111-8111-111111111111`);
  const person = (id: string) => ({ id, username: id, email: `${id}@example.com`, color: "#86efac" });
  const { as } = setup({ own: "owner", mem: "member" });
  const db = as("own", { type: "sendMessage", to: "mem", body: "local" });
  const row = { id: msg, sender_id: bob, recipient_id: ann, body: "server", created_at: "2027-01-01T00:00:00Z", read_at: null };
  const real = reducer({ db, userId: null, hydrated: true }, { type: "signIn", userId: ann, account: account({ profiles: [person(ann), person(bob)], messages: [row] }) });
  assert.deepEqual(real.db.messages.map((m) => m.body), ["local", "server"]);
  assert.ok(reducer(real, { type: "markRead", from: bob }).db.messages[1].read_at);
  const out = reducer(real, { type: "logout" }).db;
  assert.deepEqual([out.messages.map((m) => m.body), out.profiles.map((p) => p.id)], [["local"], ["own", "mem"]]);
});

test("a message shows while it is being sent, and becomes the saved one exactly once", () => {
  const [ann, bob, project, saved] = ["a", "b", "c", "d"].map((c) => c.repeat(36));
  const row = { id: saved, project_id: project, sender_id: ann, body: "hi", created_at: "2027-01-01T00:00:00Z" };
  const rows = account({
    profiles: [ann, bob].map((id) => ({ id, username: id, email: "", color: "" })),
    teams: [{ id: ann, name: "", description: "", owner_id: ann, created_at: "" }],
    team_members: [ann, bob].map((id) => ({ id, team_id: ann, user_id: id, role: "member" as const })),
    projects: [{ id: project, team_id: ann, name: "", description: "", status: "active", deadline: "" }],
  });
  const run = (from: State, ...actions: Action[]) => actions.reduce(reducer, from);
  const ids = (s: State) => s.db.project_messages.filter((m) => m.project_id === project).map((m) => m.id);
  const sending = run({ db: account({}), userId: null, hydrated: true }, { type: "signIn", userId: ann, account: rows }, { type: "sendProjectMessage", projectId: project, body: "hi", id: "tmp" });
  const arrived: Action = { type: "messageArrived", message: row, sentAs: "tmp" };
  assert.deepEqual(ids(run(sending, { type: "syncAccount", userId: ann, account: rows })), ["tmp"]); // a reload in between keeps it
  assert.deepEqual(ids(run(sending, arrived, arrived)), [saved]);
  assert.deepEqual(ids(run(sending, { type: "syncAccount", userId: ann, account: { ...rows, project_messages: [row] } }, arrived)), [saved]);
  assert.deepEqual(ids(run(sending, { type: "messageFailed", id: "tmp" })), []);
  assert.deepEqual(ids(run(sending, { type: "hydrate", state: sending })), []);
  assert.deepEqual(ids(run(sending, { type: "logout" })), []);

  // A late first copy must not undo a read receipt.
  const dm = { id: saved, sender_id: ann, recipient_id: bob, body: "hi", created_at: "2027-01-01T00:00:00Z", read_at: null };
  const read = run(sending, { type: "messageArrived", message: { ...dm, read_at: "2027-01-02T00:00:00Z" } }, { type: "messageArrived", message: dm });
  assert.deepEqual(read.db.messages.map((m) => m.read_at), ["2027-01-02T00:00:00Z"]);
});

test("owners and admins remove members, anyone can leave, and the owner always stays", () => {
  const { as } = setup({ own: "owner", adm: "admin", mem: "member", bob: "member" });
  const left = (me: string, userId: string) => as(me, { type: "removeMember", teamId: "t", userId }).team_members.map((m) => m.user_id);
  assert.deepEqual(left("mem", "bob"), ["own", "adm", "mem", "bob"]);
  assert.deepEqual(left("adm", "own"), ["own", "adm", "mem", "bob"]);
  assert.deepEqual(left("own", "own"), ["own", "adm", "mem", "bob"]);
  assert.deepEqual(left("adm", "bob"), ["own", "adm", "mem"]);
  assert.deepEqual(left("mem", "mem"), ["own", "adm"]);
});

test("a project's group chat is for its team, and counts unread messages per person", () => {
  const { as } = setup({ own: "owner", mem: "member" });
  assert.equal(as("stranger", { type: "sendProjectMessage", projectId: "p", body: "hi" }).project_messages.length, 0);
  let db = as("own", { type: "sendProjectMessage", projectId: "p", body: " hello " });
  assert.equal(db.project_messages[0].body, "hello");
  assert.equal(unreadInProject(db, "p", "own").length, 0); // my own message is not unread
  assert.equal(unreadInProject(db, "p", "mem").length, 1);
  db = as("mem", { type: "readProject", projectId: "p", readAt: db.project_messages[0].created_at });
  assert.equal(unreadInProject(db, "p", "mem").length, 0);
  db = as("own", { type: "deleteProject", projectId: "p" });
  assert.deepEqual([db.project_messages, db.project_reads], [[], []]);
});
