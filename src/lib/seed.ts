import type { DB } from "./types";

// Dates are generated relative to "today" so the demo always has
// overdue, due-today and future work no matter when it is opened.
const day = (offset: number) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.toISOString();
};
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export const DEMO_USER_ID = "u1";

/** Tiny SVG "screenshot" used as the preview of seeded image attachments (no real file in the demo). */
function mockShot(accent: string, ctaHeight: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#15121f"/><rect x="0" y="0" width="320" height="22" fill="#1c1829"/><circle cx="12" cy="11" r="4" fill="#f0526b"/><circle cx="24" cy="11" r="4" fill="#f5b544"/><circle cx="36" cy="11" r="4" fill="#3ddc84"/><rect x="24" y="48" width="150" height="14" rx="4" fill="#eceaf5"/><rect x="24" y="70" width="110" height="14" rx="4" fill="#eceaf5"/><rect x="24" y="96" width="170" height="7" rx="3" fill="#9b96b0"/><rect x="24" y="108" width="140" height="7" rx="3" fill="#9b96b0"/><rect x="24" y="${150 - ctaHeight / 2}" width="92" height="${ctaHeight}" rx="8" fill="${accent}"/><circle cx="252" cy="100" r="46" fill="#8b5cf6" opacity="0.55"/><circle cx="252" cy="100" r="26" fill="#eceaf5"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createSeed(): DB {
  return {
    profiles: [
      { id: "u1", username: "Bom", email: "bom@campus.ac.th", color: "#86efac", title: "Developer" },
      { id: "u2", username: "Mint", email: "mint@campus.ac.th", color: "#c4b5fd", title: "Designer" },
      { id: "u3", username: "Pond", email: "pond@campus.ac.th", color: "#fdba74", title: "QA" },
      { id: "u4", username: "Fah", email: "fah@campus.ac.th", color: "#7dd3fc", title: "Data Analyst" },
      { id: "u5", username: "Nan", email: "nan@campus.ac.th", color: "#f9a8d4", title: "Game Designer" },
    ],
    teams: [
      { id: "t1", name: "Dev Team", description: "ทีมพัฒนาเว็บ CampusCrew", owner_id: "u1", created_at: ago(60 * 24 * 45) },
      { id: "t2", name: "Game Dev Club", description: "ชมรมพัฒนาเกม ส่งงานแข่ง Game Jam", owner_id: "u5", created_at: ago(60 * 24 * 40) },
      { id: "t3", name: "Data Science Club", description: "ชมรมวิเคราะห์ข้อมูล", owner_id: "u4", created_at: ago(60 * 24 * 10) },
    ],
    team_members: [
      { id: "m1", team_id: "t1", user_id: "u1", role: "owner" },
      { id: "m2", team_id: "t1", user_id: "u2", role: "admin" },
      { id: "m3", team_id: "t1", user_id: "u3", role: "member" },
      { id: "m4", team_id: "t2", user_id: "u5", role: "owner" },
      { id: "m5", team_id: "t2", user_id: "u1", role: "admin" },
      { id: "m6", team_id: "t2", user_id: "u2", role: "member" },
      { id: "m7", team_id: "t3", user_id: "u4", role: "owner" },
      { id: "m8", team_id: "t3", user_id: "u1", role: "member" },
      { id: "m9", team_id: "t3", user_id: "u5", role: "member" },
    ],
    projects: [
      { id: "p1", team_id: "t1", name: "CampusCrew Website", description: "เว็บไซต์สำหรับจัดการทีมและงานกลุ่มในมหาวิทยาลัย", status: "active", deadline: day(18) },
      { id: "p2", team_id: "t2", name: "Game Jam 2026", description: "แข่งพัฒนาเกมให้เสร็จภายใน 48 ชั่วโมง", status: "done", deadline: day(-9) },
      { id: "p3", team_id: "t3", name: "Data Analytics Dashboard", description: "วิเคราะห์ข้อมูลและแสดงผลเป็นรายงาน", status: "active", deadline: day(30) },
    ],
    tasks: [
      // รอดำเนินการ
      { id: "k1", project_id: "p1", assignee_id: "u2", title: "ออกแบบหน้า Landing Page", description: "Hero, ฟีเจอร์หลัก และปุ่มเริ่มใช้งาน", status: "todo", priority: "medium", due_date: day(3), created_at: ago(60 * 24 * 4) },
      { id: "k2", project_id: "p1", assignee_id: "u1", title: "แก้ไข UI ในหน้า Dashboard", description: "", status: "todo", priority: "low", due_date: day(5), created_at: ago(60 * 24 * 3) },
      { id: "k3", project_id: "p3", assignee_id: "u4", title: "เก็บ requirement จากผู้ใช้", description: "สัมภาษณ์ผู้ใช้อย่างน้อย 5 คน", status: "todo", priority: "high", due_date: day(2), created_at: ago(60 * 24 * 2) },
      { id: "k4", project_id: "p3", assignee_id: "u5", title: "เลือกชุดข้อมูลสำหรับวิเคราะห์", description: "", status: "todo", priority: "medium", due_date: day(6), created_at: ago(60 * 24 * 2) },
      // กำลังดำเนินการ
      { id: "k5", project_id: "p1", assignee_id: "u1", title: "เชื่อมต่อ API กับ Supabase", description: "Auth, ตาราง tasks และ Row Level Security", status: "doing", priority: "high", due_date: day(0), created_at: ago(60 * 24 * 6) },
      { id: "k6", project_id: "p1", assignee_id: "u3", title: "ทดสอบระบบ Login", description: "Playwright: login → logout → login ผิดรหัส", status: "doing", priority: "medium", due_date: day(1), created_at: ago(60 * 24 * 5) },
      // รอตรวจ
      { id: "k7", project_id: "p1", assignee_id: "u2", title: "ปรับ UI ตาม Feedback", description: "", status: "review", priority: "low", due_date: day(1), created_at: ago(60 * 24 * 7) },
      { id: "k8", project_id: "p1", assignee_id: "u3", title: "แก้ไข Bug ในหน้า Calendar", description: "วันที่แสดงผิดเมื่อเปลี่ยนเดือน", status: "review", priority: "medium", due_date: day(0), created_at: ago(60 * 24 * 4) },
      // เสร็จสิ้น
      { id: "k9", project_id: "p1", assignee_id: "u1", title: "ตั้งค่า Database Schema", description: "", status: "done", priority: "medium", due_date: day(-3), completed_at: day(-4), created_at: ago(60 * 24 * 12) },
      { id: "k10", project_id: "p1", assignee_id: "u3", title: "ทำระบบแจ้งเตือน", description: "", status: "done", priority: "low", due_date: day(-1), completed_at: day(-2), created_at: ago(60 * 24 * 9) },
      { id: "k11", project_id: "p2", assignee_id: "u5", title: "ส่งเกมเข้าประกวด", description: "", status: "done", priority: "high", due_date: day(-10), completed_at: day(-11), created_at: ago(60 * 24 * 14) },
      { id: "k12", project_id: "p2", assignee_id: "u2", title: "ตัดต่อวิดีโอตัวอย่างเกม", description: "", status: "done", priority: "medium", due_date: day(-12), completed_at: day(-13), created_at: ago(60 * 24 * 15) },
    ],
    comments: [
      { id: "c1", task_id: "k5", user_id: "u2", content: "อย่าลืมเปิด RLS ที่ตาราง comments ด้วยนะ", created_at: ago(90) },
      { id: "c2", task_id: "k5", user_id: "u1", content: "รับทราบ กำลังเขียน policy อยู่", created_at: ago(45) },
    ],
    activity_logs: [
      { id: "a1", team_id: "t1", actor_id: "u2", action: "joined_team", target: "Dev Team", created_at: ago(2) },
      { id: "a2", team_id: "t1", actor_id: "u1", action: "moved_task", target: "เชื่อมต่อ API กับ Supabase", meta: "doing", created_at: ago(5) },
      { id: "a3", team_id: "t1", actor_id: "u1", action: "created_project", target: "CampusCrew Website", created_at: ago(10) },
      { id: "a7", team_id: "t1", actor_id: "u3", action: "submitted_work", target: "แก้ไข Bug ในหน้า Calendar", meta: "1", created_at: ago(30) },
      { id: "a8", team_id: "t1", actor_id: "u2", action: "submitted_work", target: "ปรับ UI ตาม Feedback", meta: "2", created_at: ago(40) },
      { id: "a4", team_id: "t1", actor_id: "u3", action: "moved_task", target: "ทำระบบแจ้งเตือน", meta: "done", created_at: ago(60) },
      { id: "a5", team_id: "t3", actor_id: "u4", action: "created_task", target: "เก็บ requirement จากผู้ใช้", created_at: ago(60 * 3) },
      { id: "a6", team_id: "t2", actor_id: "u5", action: "moved_task", target: "ส่งเกมเข้าประกวด", meta: "done", created_at: ago(60 * 24 * 2) },
    ],
    submissions: [
      // Mint's landing page: first version sent back, second version waiting for Bom (team owner) to review.
      { id: "s1", task_id: "k7", submitter_id: "u2", version: 1, note: "ปรับสีปุ่มและระยะห่างตาม feedback จากผู้ใช้รอบแรก", links: ["https://www.figma.com/design/campuscrew-landing"], files: [{ id: "f1", name: "landing-v1.png", size: 248_000, type: "image/png", preview: mockShot("#3ddc84", 18), stored: false }], status: "revision_requested", created_at: ago(60 * 26), reviewer_id: "u1", reviewed_at: ago(60 * 24), feedback: "ปุ่ม CTA ยังเล็กเกินไปบนมือถือ ขอให้สูงอย่างน้อย 44px และตัวอักษรบนปุ่มเข้มขึ้นอีกนิด" },
      { id: "s2", task_id: "k7", submitter_id: "u2", version: 2, note: "ขยายปุ่มเป็น 48px และเพิ่ม contrast ตัวอักษรบนปุ่มให้ผ่าน AA แล้ว", links: ["https://www.figma.com/design/campuscrew-landing"], files: [{ id: "f2", name: "landing-v2.png", size: 263_000, type: "image/png", preview: mockShot("#3ddc84", 30), stored: false }], status: "submitted", created_at: ago(40), reviewer_id: null, reviewed_at: null, feedback: "" },
      // Pond's calendar fix, waiting for review.
      { id: "s3", task_id: "k8", submitter_id: "u3", version: 1, note: "แก้วันที่เลื่อนเมื่อเปลี่ยนเดือน สาเหตุคือ timezone ตอนแปลงวันที่ เพิ่ม test 3 เคสแล้วผ่านทั้งหมด", links: ["https://github.com/campuscrew-demo/app/pull/42"], files: [{ id: "f3", name: "calendar-test-report.pdf", size: 182_000, type: "application/pdf", stored: false }], status: "submitted", created_at: ago(30), reviewer_id: null, reviewed_at: null, feedback: "" },
      // Pond's login tests were sent back, so the card sits in "กำลังดำเนินการ" with a ต้องแก้ไข badge.
      { id: "s4", task_id: "k6", submitter_id: "u3", version: 1, note: "เขียน Playwright test ครบ 3 เคส: login, logout และรหัสผ่านผิด", links: ["https://github.com/campuscrew-demo/app/pull/39"], files: [], status: "revision_requested", created_at: ago(60 * 20), reviewer_id: "u1", reviewed_at: ago(60 * 5), feedback: "เพิ่มเคสกรอกรหัสผ่านผิด 5 ครั้งแล้วบัญชีถูกล็อกด้วยครับ" },
      // Approved history for the finished tasks.
      { id: "s5", task_id: "k9", submitter_id: "u1", version: 1, note: "สร้าง 8 ตาราง พร้อม foreign key, index และ RLS ทุกตาราง", links: ["https://github.com/campuscrew-demo/app/pull/12"], files: [], status: "approved", created_at: day(-5), reviewer_id: "u2", reviewed_at: day(-4), feedback: "เรียบร้อยดี ผ่านครับ" },
      { id: "s6", task_id: "k10", submitter_id: "u3", version: 1, note: "แจ้งเตือนงานที่ใกล้กำหนดส่งผ่านกระดิ่งด้านบน", links: ["https://github.com/campuscrew-demo/app/pull/31"], files: [], status: "approved", created_at: day(-3), reviewer_id: "u1", reviewed_at: day(-2), feedback: "" },
      { id: "s7", task_id: "k11", submitter_id: "u5", version: 1, note: "ส่งไฟล์เกมและวิดีโอเข้าประกวดเรียบร้อย", links: ["https://drive.google.com/drive/folders/game-jam-2026"], files: [{ id: "f4", name: "game-build.zip", size: 48_500_000, type: "application/zip", stored: false }], status: "approved", created_at: day(-12), reviewer_id: "u1", reviewed_at: day(-11), feedback: "เยี่ยมมาก" },
      { id: "s8", task_id: "k12", submitter_id: "u2", version: 1, note: "วิดีโอตัวอย่างความยาว 60 วินาที", links: ["https://drive.google.com/file/d/trailer-60s"], files: [], status: "approved", created_at: day(-14), reviewer_id: "u5", reviewed_at: day(-13), feedback: "" },
    ],
    messages: [
      { id: "dm1", sender_id: "u1", recipient_id: "u2", body: "Mint ช่วยส่งไฟล์ Figma หน้า Landing ให้หน่อยได้ไหม", created_at: ago(60 * 3), read_at: ago(60 * 3) },
      { id: "dm2", sender_id: "u2", recipient_id: "u1", body: "ได้เลย เดี๋ยวแชร์ลิงก์ให้ในทีมนะ", created_at: ago(60 * 2 + 50), read_at: ago(60 * 2) },
      { id: "dm3", sender_id: "u2", recipient_id: "u1", body: "ส่งให้แล้ว ลองดูส่วน Hero ก่อน ถ้าโอเคจะทำหน้าอื่นต่อ", created_at: ago(12), read_at: null },
      { id: "dm4", sender_id: "u3", recipient_id: "u1", body: "Bug หน้า Calendar แก้แล้ว รบกวนตรวจให้หน่อยครับ", created_at: ago(30), read_at: null },
      { id: "dm5", sender_id: "u1", recipient_id: "u4", body: "Fah ชุดข้อมูลสำหรับ Dashboard ได้หรือยัง", created_at: ago(60 * 24), read_at: ago(60 * 23) },
      { id: "dm6", sender_id: "u4", recipient_id: "u1", body: "ได้แล้ว อยู่ในโฟลเดอร์ Drive ของชมรม", created_at: ago(60 * 22), read_at: ago(60 * 21) },
    ],
  };
}
