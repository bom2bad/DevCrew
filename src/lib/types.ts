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
  color: string; // avatar colour (stands in for avatar_url in the demo)
  faculty?: string;
}

export interface Team {
  id: string;
  name: string;
  description: string;
  owner_id: string;
  created_at: string;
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
}

export interface Comment {
  id: string;
  task_id: string;
  user_id: string;
  content: string;
  created_at: string;
}

export type ActivityAction =
  | "created_team"
  | "joined_team"
  | "created_project"
  | "created_task"
  | "moved_task"
  | "commented"
  | "deleted_task";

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
}

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "ต้องทำ",
  doing: "กำลังทำ",
  review: "รอตรวจ",
  done: "เสร็จแล้ว",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "ต่ำ",
  medium: "กลาง",
  high: "สูง",
};

export const ROLE_LABEL: Record<Role, string> = {
  owner: "เจ้าของทีม",
  admin: "แอดมิน",
  member: "สมาชิก",
};
