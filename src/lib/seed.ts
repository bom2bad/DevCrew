import type { DB } from "./types";

// Dates are generated relative to "today" so the demo always has
// overdue, due-soon and future work no matter when it is opened.
const day = (offset: number) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.toISOString();
};
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

export const DEMO_USER_ID = "u1";

export function createSeed(): DB {
  return {
    profiles: [
      { id: "u1", username: "ภูมิ", email: "phum@campus.ac.th", color: "#c6f432", faculty: "วิศวกรรมคอมพิวเตอร์" },
      { id: "u2", username: "มายด์", email: "mind@campus.ac.th", color: "#8b7bff", faculty: "นิเทศศาสตร์" },
      { id: "u3", username: "ต้นกล้า", email: "tonkla@campus.ac.th", color: "#5cc8ff", faculty: "วิทยาการคอมพิวเตอร์" },
      { id: "u4", username: "แพรว", email: "praew@campus.ac.th", color: "#ffb547", faculty: "บริหารธุรกิจ" },
      { id: "u5", username: "เจ", email: "jay@campus.ac.th", color: "#ff7a7a", faculty: "ศิลปกรรม" },
    ],
    teams: [
      { id: "t1", name: "ทีมโปรเจกต์จบ CPE", description: "ระบบจองห้องแล็บด้วย QR สำหรับคณะวิศวะ", owner_id: "u1", created_at: ago(24 * 30) },
      { id: "t2", name: "ชมรมดนตรีสากล", description: "จัดคอนเสิร์ตการกุศลปลายภาค", owner_id: "u2", created_at: ago(24 * 20) },
    ],
    team_members: [
      { id: "m1", team_id: "t1", user_id: "u1", role: "owner" },
      { id: "m2", team_id: "t1", user_id: "u3", role: "admin" },
      { id: "m3", team_id: "t1", user_id: "u5", role: "member" },
      { id: "m4", team_id: "t2", user_id: "u2", role: "owner" },
      { id: "m5", team_id: "t2", user_id: "u1", role: "member" },
      { id: "m6", team_id: "t2", user_id: "u4", role: "admin" },
    ],
    projects: [
      { id: "p1", team_id: "t1", name: "LabQR — ระบบจองห้องแล็บ", description: "เว็บจองห้องแล็บ สแกน QR เช็กอิน และแดชบอร์ดสำหรับเจ้าหน้าที่", status: "active", deadline: day(18) },
      { id: "p2", team_id: "t1", name: "รายงานบทที่ 1–3", description: "เอกสารเสนออาจารย์ที่ปรึกษา", status: "active", deadline: day(6) },
      { id: "p3", team_id: "t2", name: "Charity Night 2026", description: "คอนเสิร์ตการกุศล หอประชุมใหญ่", status: "active", deadline: day(25) },
    ],
    tasks: [
      { id: "k1", project_id: "p1", assignee_id: "u1", title: "ออกแบบ Database schema", description: "ตาราง rooms, bookings, check_ins พร้อม foreign key", status: "done", priority: "high", due_date: day(-5), created_at: ago(24 * 12) },
      { id: "k2", project_id: "p1", assignee_id: "u3", title: "หน้า Login ด้วยอีเมลมหาวิทยาลัย", description: "จำกัดเฉพาะโดเมน @campus.ac.th", status: "review", priority: "high", due_date: day(1), created_at: ago(24 * 9) },
      { id: "k3", project_id: "p1", assignee_id: "u5", title: "ออกแบบ UI หน้าจองห้อง", description: "Mobile first, เลือกวันและช่วงเวลา", status: "doing", priority: "medium", due_date: day(3), created_at: ago(24 * 7) },
      { id: "k4", project_id: "p1", assignee_id: "u1", title: "API สร้างการจอง + ตรวจเวลาชน", description: "ป้องกันการจองซ้อนช่วงเวลาเดียวกัน", status: "doing", priority: "high", due_date: day(4), created_at: ago(24 * 6) },
      { id: "k5", project_id: "p1", assignee_id: null, title: "สร้าง QR สำหรับเช็กอิน", description: "", status: "todo", priority: "medium", due_date: day(9), created_at: ago(24 * 3) },
      { id: "k6", project_id: "p1", assignee_id: "u3", title: "เขียน E2E test ด้วย Playwright", description: "Flow: login → จอง → ยกเลิก", status: "todo", priority: "low", due_date: day(14), created_at: ago(24 * 2) },
      { id: "k7", project_id: "p2", assignee_id: "u5", title: "บทที่ 1 ที่มาและความสำคัญ", description: "", status: "done", priority: "medium", due_date: day(-2), created_at: ago(24 * 10) },
      { id: "k8", project_id: "p2", assignee_id: "u1", title: "บทที่ 2 ทฤษฎีที่เกี่ยวข้อง", description: "อ้างอิงอย่างน้อย 10 แหล่ง", status: "doing", priority: "high", due_date: day(2), created_at: ago(24 * 8) },
      { id: "k9", project_id: "p2", assignee_id: "u3", title: "บทที่ 3 วิธีดำเนินงาน", description: "", status: "todo", priority: "high", due_date: day(-1), created_at: ago(24 * 5) },
      { id: "k10", project_id: "p3", assignee_id: "u4", title: "ติดต่อสปอนเซอร์ 5 ราย", description: "", status: "doing", priority: "high", due_date: day(5), created_at: ago(24 * 6) },
      { id: "k11", project_id: "p3", assignee_id: "u2", title: "ล็อกคิวซ้อมวง", description: "", status: "done", priority: "medium", due_date: day(-3), created_at: ago(24 * 9) },
      { id: "k12", project_id: "p3", assignee_id: "u1", title: "ทำโปสเตอร์โปรโมต", description: "ขนาด A3 + IG story", status: "todo", priority: "medium", due_date: day(8), created_at: ago(24 * 2) },
    ],
    comments: [
      { id: "c1", task_id: "k2", user_id: "u1", content: "เพิ่มข้อความ error ตอนใช้อีเมลนอกโดเมนด้วยนะ", created_at: ago(5) },
      { id: "c2", task_id: "k2", user_id: "u3", content: "แก้แล้ว รอรีวิวครับ", created_at: ago(2) },
    ],
    activity_logs: [
      { id: "a1", team_id: "t1", actor_id: "u3", action: "moved_task", target: "หน้า Login ด้วยอีเมลมหาวิทยาลัย", meta: "review", created_at: ago(2) },
      { id: "a2", team_id: "t1", actor_id: "u3", action: "commented", target: "หน้า Login ด้วยอีเมลมหาวิทยาลัย", created_at: ago(2) },
      { id: "a3", team_id: "t2", actor_id: "u4", action: "moved_task", target: "ติดต่อสปอนเซอร์ 5 ราย", meta: "doing", created_at: ago(6) },
      { id: "a4", team_id: "t1", actor_id: "u1", action: "created_task", target: "สร้าง QR สำหรับเช็กอิน", created_at: ago(24 * 3) },
      { id: "a5", team_id: "t2", actor_id: "u1", action: "joined_team", target: "ชมรมดนตรีสากล", created_at: ago(24 * 4) },
    ],
  };
}
