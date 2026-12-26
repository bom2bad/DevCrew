"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from "react";
import { keepOnlyFiles } from "./file-store";
import { isRemote, runRemote, taskError } from "./remote";
import { canReview, isOnServer, latestSubmission, reducer, roleIn, uid, unreadInProject, type Action, type State } from "./rules";
import { createSeed } from "./seed";
import { loadAccount, supabase } from "./supabase";
import type { DB, DirectMessage, ProjectMessage, Role, Submission } from "./types";

export { canReview, canSubmit, isOnServer, latestSubmission, moveBlockReason, sharesTeam, teamByCode, unreadInProject, type Action } from "./rules";
export { DEMO_JOIN_CODE, DEMO_USER_ID } from "./seed";

const STORAGE_KEY = "devcrew:v5"; // bumped when the seed data shape changes

interface Store {
  db: DB;
  me: DB["profiles"][number] | null;
  hydrated: boolean;
  dispatch: React.Dispatch<Action>;
  /**
   * Like dispatch, but work on the server is saved there first. Resolves to null when saved, or to a message for the user.
   * Demo data changes at once, exactly like dispatch.
   */
  act: (action: Action) => Promise<string | null>;
  /** Loads the account's teams and work from Supabase again. Does nothing for the demo user; keeps the saved copy when offline. */
  refresh: () => Promise<void>;
  /** Teams the signed-in user belongs to — the same filter RLS applies server-side. */
  myTeamIds: string[];
  roleIn: (teamId: string) => Role | null;
  /** Unread private messages, plus unread messages in the group chats of my projects. */
  unreadCount: number;
  /** Submissions waiting for me to review. */
  reviewQueue: Submission[];
}

const StoreContext = createContext<Store | null>(null);

const EMPTY_DB: DB = { profiles: [], teams: [], team_members: [], projects: [], tasks: [], comments: [], activity_logs: [], messages: [], project_messages: [], project_reads: [], submissions: [] };

/** Removes data saved under the old CampusCrew name, and stored files whose task no longer exists. */
function cleanUp(db: DB) {
  Object.keys(localStorage).filter((k) => k.startsWith("campuscrew:")).forEach((k) => localStorage.removeItem(k));
  indexedDB.deleteDatabase("campuscrew-files");
  // shortcut: a file another tab is submitting at this exact moment could be removed; move to server storage to fix.
  keepOnlyFiles(db.submissions.flatMap((s) => s.files.map((f) => f.id))).catch(() => {});
}

export function StoreProvider({ children, onSaveError }: { children: React.ReactNode; onSaveError: () => void }) {
  // Start empty; the seed (which depends on "today") is created in the browser only.
  const [state, dispatch] = useReducer(reducer, { db: EMPTY_DB, userId: null, hydrated: false });
  const turn = useRef(0); // a load that was overtaken by a newer load or change is out of date: ignore it

  useEffect(() => {
    let saved: Omit<State, "hydrated"> = { db: createSeed(), userId: null };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch { /* unreadable data: start from the demo data */ }
    dispatch({ type: "hydrate", state: saved });
    try { cleanUp(saved.db); } catch { /* storage blocked: nothing to clean */ }

    // Another tab saved: take its data, so this tab never writes an old copy over it.
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) dispatch({ type: "hydrate", state: JSON.parse(e.newValue) });
    };
    window.addEventListener("storage", onStorage);

    // Real accounts: Supabase says who is signed in when the page opens (also after the link in the confirmation email).
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !session)) dispatch({ type: "sessionEnded" });
      // Offline: keep the copy saved in this browser.
      else if (event === "INITIAL_SESSION") {
        const userId = session!.user.id;
        const mine = ++turn.current;
        loadAccount(userId).then((account) => { if (mine === turn.current) dispatch({ type: "signIn", userId, account }); }, () => {});
      }
    });
    return () => { window.removeEventListener("storage", onStorage); data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ db: state.db, userId: state.userId }));
    } catch {
      onSaveError();
    }
  }, [state, onSaveError]);

  const { userId } = state;
  const latest = useRef(state);
  useEffect(() => { latest.current = state; });

  // Messages that arrived while the newest load was running: it may not include them, so they are added again after it.
  const arrivals = useRef<Action[]>([]);
  const arrive = useCallback((message: DirectMessage | ProjectMessage, sentAs?: string) => {
    const action: Action = { type: "messageArrived", message, sentAs };
    arrivals.current.push(action);
    dispatch(action);
  }, []);

  const refresh = useCallback(async () => {
    if (!userId || !isOnServer(userId)) return;
    const mine = ++turn.current;
    arrivals.current = [];
    try {
      const account = await loadAccount(userId);
      if (mine !== turn.current) return;
      dispatch({ type: "syncAccount", userId, account });
      arrivals.current.forEach(dispatch);
    } catch { /* offline: keep the saved copy */ }
  }, [userId]);

  const act = useCallback(async (action: Action) => {
    if (!isRemote(action) || !userId) { dispatch(action); return null; }
    const { db } = latest.current;
    // Chat never waits for a full reload: a message shows at once, and only its own row comes back.
    if (action.type === "sendMessage" || action.type === "sendProjectMessage") {
      const id = uid();
      dispatch({ ...action, id });
      try {
        const saved = await runRemote(db, userId, action);
        if (saved) arrive(saved, id);
        return null;
      } catch (error) {
        dispatch({ type: "messageFailed", id });
        refresh();
        return taskError(error);
      }
    }
    // Moving a card, changing a field or reading a chat shows at once, and is put back if the server refuses.
    const reading = action.type === "markRead" || action.type === "readProject";
    if (!reading) turn.current++;
    const instant = reading || action.type === "moveTask" || action.type === "updateTask";
    if (instant) dispatch(action);
    let problem: string | null = null;
    try {
      await runRemote(db, userId, action);
    } catch (error) {
      problem = taskError(error);
      // An open chat would mark itself read again at once, over and over: the next load brings the true state instead.
      if (instant && !reading) dispatch({ type: "syncAccount", userId, account: db });
    }
    if (reading && !problem) return null;
    const loaded = refresh();
    if (!problem) await loaded; // offline, loading retries for several seconds: tell the user first
    return problem;
  }, [userId, refresh, arrive]);

  // Coming back to the tab shows what teammates did in the meantime.
  useEffect(() => {
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  // New messages and read receipts arrive over a WebSocket, on every page. RLS decides which rows Supabase sends.
  useEffect(() => {
    if (!userId || !isOnServer(userId)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => { timer ??= setTimeout(() => { timer = undefined; refresh(); }, 200); }; // several at once load once
    const got = ({ new: row }: { new: DirectMessage | ProjectMessage }) => {
      arrive(row);
      const { profiles, projects } = latest.current.db;
      // From a new teammate or project: load those too.
      if (!profiles.some((p) => p.id === row.sender_id) || ("project_id" in row && !projects.some((p) => p.id === row.project_id))) soon();
    };
    const channel = supabase.channel(`chat-${Math.random()}`) // a new name each time: the old channel may still be closing
      .on<DirectMessage>("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages", filter: `recipient_id=eq.${userId}` }, got)
      .on<DirectMessage>("postgres_changes", { event: "UPDATE", schema: "public", table: "direct_messages", filter: `sender_id=eq.${userId}` }, got)
      .on<ProjectMessage>("postgres_changes", { event: "INSERT", schema: "public", table: "project_messages", filter: `sender_id=neq.${userId}` }, got)
      .subscribe((status) => { if (status === "SUBSCRIBED") soon(); }); // also after a lost connection: fetch what was missed
    return () => { clearTimeout(timer); supabase.removeChannel(channel); };
  }, [userId, refresh, arrive]);

  const me = state.db.profiles.find((p) => p.id === state.userId) ?? null;
  const myTeamIds = useMemo(
    () => state.db.team_members.filter((m) => m.user_id === state.userId).map((m) => m.team_id),
    [state.db.team_members, state.userId],
  );
  const reviewQueue = useMemo(
    () => state.db.submissions.filter((x) => canReview(state.db, x, state.userId) && latestSubmission(state.db, x.task_id)?.id === x.id),
    [state.db, state.userId],
  );
  const unreadCount = state.db.messages.filter((m) => m.recipient_id === state.userId && !m.read_at).length
    + state.db.projects.filter((p) => myTeamIds.includes(p.team_id)).reduce((n, p) => n + unreadInProject(state.db, p.id, state.userId).length, 0);
  const role = useCallback((teamId: string) => roleIn(state.db, teamId, state.userId), [state.db, state.userId]);

  return (
    <StoreContext.Provider value={{ db: state.db, me, hydrated: state.hydrated, dispatch, act, refresh, myTeamIds, roleIn: role, unreadCount, reviewQueue }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
