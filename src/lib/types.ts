// Types mirror the Supabase/PostgreSQL schema in supabase/schema.sql
// so the local demo store can be swapped for real queries later.

export type Role = "owner" | "admin" | "member";
export type TaskStatus = "todo" | "doing" | "review" | "done";
export type Priority = "low" | "medium" | "high";
export type ProjectStatus = "active" | "paused" | "done";

export interface Profile {
  id: string;
  username: string;
  email: string;
  color: string; // avatar colour, used when there is no picture
  avatar_url?: string; // profile picture: a small JPEG as a data: URL
  title?: string; // position / role in the crew, e.g. "Developer"
}

export interface Team {
  id: string;
  name: string;
  description: string;
  owner_id: string;
  created_at: string;
  /** Demo teams only. Real codes stay in team_invites, where only owners and admins can read them. */
  invite_code?: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  user_id: string;
  role: Role;
}

export interface Project {
  id: string;
  team_id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  deadline: string; // ISO date
}

export interface Task {
  id: string;
  project_id: string;
  assignee_id: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  due_date: string; // ISO date
  created_at: string;
  completed_at?: string | null; // set when the task moves to "done", cleared if reopened
}

export interface Comment {
  id: string;
  task_id: string;
  user_id: string;
  content: string;
  created_at: string;
}

/** One-to-one private message. Only the sender and recipient can read it (see RLS in schema.sql). */
export interface DirectMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

/** A message in the group chat of a project. */
export interface ProjectMessage {
  id: string;
  project_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

/** How far a person has read a project's group chat. */
export interface ProjectRead {
  project_id: string;
  user_id: string;
  read_at: string;
}

/*
  Review workflow (separate from task status on purpose: "sent" is not "done"):
  submitted → in_review → approved (task becomes done)
                        ↘ revision_requested (task goes back to doing, member resubmits as v2, v3…)
*/
export type ReviewStatus = "submitted" | "in_review" | "revision_requested" | "approved";

export interface Attachment {
  id: string;
  name: string;
  size: number; // bytes
  type: string; // MIME type
  preview?: string; // small image thumbnail (data URL) so the list can show it without loading the file
  path?: string; // where the file is in Supabase Storage; without it the file is in this browser
  stored: boolean; // false = example file in the demo seed, no bytes to open
}

export interface Submission {
  id: string;
  task_id: string;
  submitter_id: string;
  version: number; // 1, 2, 3… one per send
  note: string;
  links: string[];
  files: Attachment[];
  status: ReviewStatus;
  created_at: string;
  reviewer_id: string | null;
  reviewed_at: string | null;
  feedback: string;
}

export const REVIEW_LABEL: Record<ReviewStatus, string> = {
  submitted: "ส่งแล้ว รอรีวิว",
  in_review: "กำลังรีวิว",
  revision_requested: "ต้องแก้ไข",
  approved: "ผ่านการรีวิว",
};

export type ActivityAction =
  | "created_team"
  | "joined_team"
  | "created_project"
  | "deleted_project"
  | "removed_member"
  | "created_task"
  | "moved_task"
  | "commented"
  | "deleted_task"
  | "submitted_work"
  | "approved_work"
  | "requested_revision";

export interface ActivityLog {
  id: string;
  team_id: string;
  actor_id: string;
  action: ActivityAction;
  target: string; // human-readable name of the thing acted on
  meta?: string; // e.g. new status
  created_at: string;
}

export interface DB {
  profiles: Profile[];
  teams: Team[];
  team_members: TeamMember[];
  projects: Project[];
  tasks: Task[];
  comments: Comment[];
  activity_logs: ActivityLog[];
  messages: DirectMessage[];
  project_messages: ProjectMessage[];
  project_reads: ProjectRead[];
  submissions: Submission[];
}

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "รอดำเนินการ",
  doing: "กำลังดำเนินการ",
  review: "รอรีวิว",
  done: "เสร็จสิ้น",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "ต่ำ",
  medium: "ปานกลาง",
  high: "ด่วน",
};

/** Project status shown in the UI is derived from its tasks, so it can never drift out of sync. */
export type DerivedProjectStatus = "not_started" | "in_progress" | "done";
export const PROJECT_STATUS_LABEL: Record<DerivedProjectStatus, string> = {
  not_started: "ยังไม่เริ่ม",
  in_progress: "กำลังดำเนินการ",
  done: "เสร็จสิ้น",
};

/** Suggestions for the free-text position field. */
export const POSITION_SUGGESTIONS = ["Developer", "Frontend Developer", "Backend Developer", "Designer", "UX/UI Designer", "QA", "Data Analyst", "Project Manager", "Game Designer", "Content Creator"];

export const ROLE_LABEL: Record<Role, string> = {
  owner: "เจ้าของทีม",
  admin: "แอดมิน",
  member: "สมาชิก",
};
