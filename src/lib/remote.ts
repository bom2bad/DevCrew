import { deleteFiles, getFile } from "./file-store";
import { isOnServer, teamOfTask, type Action } from "./rules";
import { supabase } from "./supabase";
import type { ActivityAction, DB, DirectMessage, ProjectMessage } from "./types";
import { toDateInput } from "./utils";

/*
  The Supabase side of the actions in rules.ts, for projects, tasks and chats that live on the server.
  Nothing here checks permissions: RLS and the functions in schema.sql do, and an error is thrown when they refuse.
*/

export function isRemote(action: Action): boolean {
  switch (action.type) {
    case "removeMember":
    case "createProject":
      return isOnServer(action.teamId);
    case "deleteProject":
    case "createTask":
    case "sendProjectMessage":
    case "readProject":
      return isOnServer(action.projectId);
    case "moveTask":
    case "updateTask":
    case "deleteTask":
    case "comment":
    case "submitWork":
      return isOnServer(action.taskId);
    case "withdrawSubmission":
    case "startReview":
    case "reviewSubmission":
      return isOnServer(action.submissionId);
    case "sendMessage":
      return isOnServer(action.to);
    case "markRead":
      return isOnServer(action.from);
    default:
      return false;
  }
}

const bucket = supabase.storage.from("submissions");

/** Removes files whose submission is gone. shortcut: files of a deleted team, or files this browser has not loaded, stay in the bucket where nobody can open them; clean up with a scheduled job if space runs out. */
async function removeFiles(paths: string[]) {
  if (paths.length) await bucket.remove(paths);
}
const filesOf = (db: DB, taskIds: string[]) =>
  db.submissions.filter((s) => taskIds.includes(s.task_id)).flatMap((s) => s.files.flatMap((f) => f.path ?? []));

/** Sending a message gives back the saved row. */
export async function runRemote(db: DB, me: string, action: Action): Promise<DirectMessage | ProjectMessage | void> {
  // The history is a nice-to-have: failing to write it must not make a saved change look like an error.
  const log = async (team_id: string, type: ActivityAction, target: string, meta?: string) => {
    await supabase.from("activity_logs").insert({ team_id, actor_id: me, action: type, target, meta });
  };
  // .single() turns "no row changed" (deleted, or no longer allowed) into an error.

  switch (action.type) {
    case "removeMember": {
      const { teamId, userId } = action;
      await supabase.from("team_members").delete().eq("team_id", teamId).eq("user_id", userId).select("id").single().throwOnError();
      if (userId === me) return; // someone who left can no longer write to the team's history
      return log(teamId, "removed_member", db.profiles.find((p) => p.id === userId)!.username);
    }

    case "createProject": {
      const { teamId: team_id, name, description, deadline } = action;
      await supabase.from("projects").insert({ team_id, name, description, deadline }).throwOnError();
      return log(team_id, "created_project", name);
    }

    case "deleteProject": {
      const project = db.projects.find((p) => p.id === action.projectId)!;
      await supabase.from("projects").delete().eq("id", project.id).select("id").single().throwOnError();
      await removeFiles(filesOf(db, db.tasks.filter((t) => t.project_id === project.id).map((t) => t.id)));
      return log(project.team_id, "deleted_project", project.name);
    }

    case "createTask": {
      const { projectId: project_id, title, description, priority, due_date, assignee_id, status } = action;
      await supabase.from("tasks").insert({ project_id, title, description, priority, due_date, assignee_id, status }).throwOnError();
      return log(db.projects.find((p) => p.id === project_id)!.team_id, "created_task", title);
    }

    case "withdrawSubmission": {
      const sub = db.submissions.find((s) => s.id === action.submissionId)!;
      await supabase.rpc("withdraw_submission", { p_submission: sub.id }).throwOnError();
      return removeFiles(sub.files.flatMap((f) => f.path ?? []));
    }

    case "startReview":
      await supabase.rpc("start_review", { p_submission: action.submissionId }).throwOnError();
      return;

    case "reviewSubmission":
      await supabase.rpc("review_submission", { p_submission: action.submissionId, p_approve: action.decision === "approve", p_feedback: action.feedback.trim() }).throwOnError();
      return;

    case "sendMessage":
      return (await supabase.from("direct_messages").insert({ sender_id: me, recipient_id: action.to, body: action.body.trim() }).select().single().throwOnError()).data;

    case "markRead":
      await supabase.from("direct_messages").update({ read_at: new Date().toISOString() }).eq("sender_id", action.from).eq("recipient_id", me).is("read_at", null).throwOnError();
      return;

    case "sendProjectMessage":
      return (await supabase.from("project_messages").insert({ project_id: action.projectId, sender_id: me, body: action.body.trim() }).select().single().throwOnError()).data;

    case "readProject":
      await supabase.from("project_reads").upsert({ project_id: action.projectId, user_id: me, read_at: action.readAt }).throwOnError();
      return;
  }

  if (!("taskId" in action)) return;
  const { task, teamId } = teamOfTask(db, action.taskId);
  if (!task || !teamId) throw new Error("task not found");

  switch (action.type) {
    case "moveTask":
      await supabase.from("tasks").update({ status: action.status }).eq("id", task.id).select("id").single().throwOnError();
      return log(teamId, "moved_task", task.title, action.status);

    case "updateTask": {
      const { due_date, ...patch } = action.patch;
      // The column is a plain date: send the day the user sees, not the UTC one.
      await supabase.from("tasks").update(due_date ? { ...patch, due_date: toDateInput(due_date) } : patch).eq("id", task.id).select("id").single().throwOnError();
      return;
    }

    case "deleteTask":
      await supabase.from("tasks").delete().eq("id", task.id).select("id").single().throwOnError();
      await removeFiles(filesOf(db, [task.id]));
      return log(teamId, "deleted_task", task.title);

    case "comment":
      await supabase.from("comments").insert({ task_id: task.id, user_id: me, content: action.content }).throwOnError();
      return log(teamId, "commented", task.title);

    case "submitWork": {
      const { data: id } = await supabase.rpc("submit_work", { p_task: task.id, p_note: action.note.trim(), p_links: action.links }).throwOnError();
      const paths: string[] = [];
      try {
        for (const f of action.files) {
          const blob = await getFile(f.id);
          if (!blob) throw new Error("file not found");
          // Storage keys must be plain ASCII, so the real (often Thai) name is kept in the table instead.
          const path = `${teamId}/${id}/${f.id}.${f.name.split(".").pop()!.toLowerCase()}`;
          const { error } = await bucket.upload(path, blob, { contentType: f.type });
          if (error) throw error;
          paths.push(path);
          await supabase.from("submission_files").insert({ submission_id: id, path, name: f.name, size: f.size, mime: f.type }).throwOnError();
        }
      } catch (error) {
        // Half-sent work would reach the reviewer without its files: take it back so the sender can retry.
        await supabase.rpc("withdraw_submission", { p_submission: id });
        await removeFiles(paths);
        throw error;
      }
      deleteFiles(action.files.map((f) => f.id)).catch(() => {}); // the copies in this browser are no longer needed
    }
  }
}

/** Opens a submitted file; only members of the team get it (Storage policy in schema.sql). */
export const downloadFile = async (path: string) => (await bucket.download(path)).data;

/** What to tell the user when the server refuses a change (messages come from schema.sql). */
export function taskError(error: unknown): string {
  const { code, message = "" } = error as { code?: string; message?: string };
  if (message.includes("already reviewed") || message.includes("cannot withdraw")) return "มีคนรีวิวงานนี้ไปก่อนแล้ว";
  if (message.includes("not open for submission")) return "งานนี้ถูกส่งไปแล้ว";
  if (code === "PGRST116" || code === "42501" || code === "P0001" || code === "23503") return "ทำไม่ได้ งานนี้อาจถูกลบหรือเปลี่ยนไปแล้ว หรือสิทธิ์ของคุณเปลี่ยนไป";
  return "บันทึกไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง";
}
