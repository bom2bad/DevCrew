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
/** Joins "Design System", the one demo team the demo user is not in yet. */
export const DEMO_JOIN_CODE = "CREW2345";

/** Tiny SVG "screenshot" used as the preview of seeded image attachments (no real file in the demo). */
function mockShot(accent: string, ctaHeight: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#15121f"/><rect x="0" y="0" width="320" height="22" fill="#1c1829"/><circle cx="12" cy="11" r="4" fill="#f0526b"/><circle cx="24" cy="11" r="4" fill="#f5b544"/><circle cx="36" cy="11" r="4" fill="#3ddc84"/><rect x="24" y="48" width="150" height="14" rx="4" fill="#eceaf5"/><rect x="24" y="70" width="110" height="14" rx="4" fill="#eceaf5"/><rect x="24" y="96" width="170" height="7" rx="3" fill="#9b96b0"/><rect x="24" y="108" width="140" height="7" rx="3" fill="#9b96b0"/><rect x="24" y="${150 - ctaHeight / 2}" width="92" height="${ctaHeight}" rx="8" fill="${accent}"/><circle cx="252" cy="100" r="46" fill="#8b5cf6" opacity="0.55"/><circle cx="252" cy="100" r="26" fill="#eceaf5"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createSeed(): DB {
  return {
    profiles: [
      { id: "u1", username: "Bom", email: "bom@example.com", color: "#86efac", title: "Full-stack Developer" },
      { id: "u2", username: "Mint", email: "mint@example.com", color: "#c4b5fd", title: "UI/UX Designer" },
      { id: "u3", username: "Pond", email: "pond@example.com", color: "#fdba74", title: "QA Engineer" },
      { id: "u4", username: "Fah", email: "fah@example.com", color: "#7dd3fc", title: "Backend Developer" },
      { id: "u5", username: "Nan", email: "nan@example.com", color: "#f9a8d4", title: "Mobile Developer" },
    ],
    teams: [
      { id: "t1", name: "Web Platform", description: "ทีมพัฒนาเว็บแอป DevCrew", owner_id: "u1", created_at: ago(60 * 24 * 45) },
      { id: "t2", name: "Mobile Squad", description: "ทีมแอปมือถือ iOS และ Android", owner_id: "u5", created_at: ago(60 * 24 * 40) },
      { id: "t3", name: "API & Data", description: "ทีม Backend ดูแล Public API และฐานข้อมูล", owner_id: "u4", created_at: ago(60 * 24 * 10) },
      { id: "t4", name: "Design System", description: "ทีมดูแลสี ฟอนต์ และคอมโพเนนต์กลาง", owner_id: "u2", created_at: ago(60 * 24 * 20), invite_code: DEMO_JOIN_CODE },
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
      { id: "m10", team_id: "t4", user_id: "u2", role: "owner" },
      { id: "m11", team_id: "t4", user_id: "u3", role: "member" },
    ],
    projects: [
      { id: "p1", team_id: "t1", name: "DevCrew Web App", description: "เว็บแอปจัดการงานและรีวิวของทีม", status: "active", deadline: day(18) },
      { id: "p2", team_id: "t2", name: "Mobile App v1.0", description: "ปล่อยแอปเวอร์ชันแรกขึ้น App Store และ Play Store", status: "done", deadline: day(-9) },
      { id: "p3", team_id: "t3", name: "Public API v2", description: "REST API เวอร์ชันใหม่ พร้อมเอกสาร OpenAPI", status: "active", deadline: day(30) },
      { id: "p4", team_id: "t4", name: "Component Library", description: "ชุดปุ่ม ฟอร์ม และการ์ดที่ทุกทีมใช้ร่วมกัน", status: "active", deadline: day(21) },
    ],
    tasks: [
      { id: "k20", project_id: "p4", assignee_id: "u2", title: "กำหนดชุดสีสำหรับธีมสว่าง", description: "ตรวจ contrast ให้ผ่าน AA", status: "doing", priority: "medium", due_date: day(4), created_at: ago(60 * 24 * 3) },
      { id: "k21", project_id: "p4", assignee_id: null, title: "เขียนตัวอย่างการใช้ปุ่ม", description: "ครบทุกขนาดและทุกสถานะ", status: "todo", priority: "low", due_date: day(8), created_at: ago(60 * 24 * 2) },
      // รอดำเนินการ
      { id: "k1", project_id: "p1", assignee_id: "u2", title: "ออกแบบ Flow Onboarding", description: "สมัคร → สร้างทีม → เชิญเพื่อนร่วมทีม", status: "todo", priority: "medium", due_date: day(3), created_at: ago(60 * 24 * 4) },
      { id: "k2", project_id: "p1", assignee_id: "u1", title: "Refactor Dashboard เป็น Server Component", description: "ลด bundle ฝั่ง client และโหลดข้อมูลบน server", status: "todo", priority: "low", due_date: day(5), created_at: ago(60 * 24 * 3) },
      { id: "k3", project_id: "p3", assignee_id: "u4", title: "ออกแบบ endpoint /v2/tasks", description: "Cursor pagination และ filter ตามสถานะ", status: "todo", priority: "high", due_date: day(2), created_at: ago(60 * 24 * 2) },
      { id: "k4", project_id: "p3", assignee_id: "u5", title: "เขียนเอกสาร OpenAPI", description: "", status: "todo", priority: "medium", due_date: day(6), created_at: ago(60 * 24 * 2) },
      // กำลังดำเนินการ
      { id: "k5", project_id: "p1", assignee_id: "u1", title: "เชื่อมต่อ API กับ Supabase", description: "Auth, ตาราง tasks และ Row Level Security", status: "doing", priority: "high", due_date: day(0), created_at: ago(60 * 24 * 6) },
      { id: "k6", project_id: "p1", assignee_id: "u3", title: "เขียน E2E test ระบบ Login", description: "Playwright: login → logout → login ผิดรหัส", status: "doing", priority: "medium", due_date: day(1), created_at: ago(60 * 24 * 5) },
      // รอรีวิว
      { id: "k7", project_id: "p1", assignee_id: "u2", title: "ปรับ UI หน้า Landing ตาม Feedback", description: "", status: "review", priority: "low", due_date: day(1), created_at: ago(60 * 24 * 7) },
      { id: "k8", project_id: "p1", assignee_id: "u3", title: "แก้ไข Bug ในหน้า Calendar", description: "วันที่แสดงผิดเมื่อเปลี่ยนเดือน", status: "review", priority: "medium", due_date: day(0), created_at: ago(60 * 24 * 4) },
      // เสร็จสิ้น
      { id: "k9", project_id: "p1", assignee_id: "u1", title: "ตั้งค่า Database Schema", description: "", status: "done", priority: "medium", due_date: day(-3), completed_at: day(-4), created_at: ago(60 * 24 * 12) },
      { id: "k10", project_id: "p1", assignee_id: "u3", title: "ทำระบบแจ้งเตือน", description: "", status: "done", priority: "low", due_date: day(-1), completed_at: day(-2), created_at: ago(60 * 24 * 9) },
      { id: "k11", project_id: "p2", assignee_id: "u5", title: "ส่งแอปเข้า App Store Review", description: "", status: "done", priority: "high", due_date: day(-10), completed_at: day(-11), created_at: ago(60 * 24 * 14) },
      { id: "k12", project_id: "p2", assignee_id: "u2", title: "ทำ Screenshot หน้า Store", description: "", status: "done", priority: "medium", due_date: day(-12), completed_at: day(-13), created_at: ago(60 * 24 * 15) },
    ],
    comments: [
      { id: "c1", task_id: "k5", user_id: "u2", content: "อย่าลืมเปิด RLS ที่ตาราง comments ด้วยนะ", created_at: ago(90) },
      { id: "c2", task_id: "k5", user_id: "u1", content: "รับทราบ กำลังเขียน policy อยู่", created_at: ago(45) },
    ],
    activity_logs: [
      { id: "a1", team_id: "t1", actor_id: "u2", action: "joined_team", target: "Web Platform", created_at: ago(2) },
      { id: "a2", team_id: "t1", actor_id: "u1", action: "moved_task", target: "เชื่อมต่อ API กับ Supabase", meta: "doing", created_at: ago(5) },
      { id: "a3", team_id: "t1", actor_id: "u1", action: "created_project", target: "DevCrew Web App", created_at: ago(10) },
      { id: "a7", team_id: "t1", actor_id: "u3", action: "submitted_work", target: "แก้ไข Bug ในหน้า Calendar", meta: "1", created_at: ago(30) },
      { id: "a8", team_id: "t1", actor_id: "u2", action: "submitted_work", target: "ปรับ UI หน้า Landing ตาม Feedback", meta: "2", created_at: ago(40) },
      { id: "a4", team_id: "t1", actor_id: "u3", action: "moved_task", target: "ทำระบบแจ้งเตือน", meta: "done", created_at: ago(60) },
      { id: "a5", team_id: "t3", actor_id: "u4", action: "created_task", target: "ออกแบบ endpoint /v2/tasks", created_at: ago(60 * 3) },
      { id: "a6", team_id: "t2", actor_id: "u5", action: "moved_task", target: "ส่งแอปเข้า App Store Review", meta: "done", created_at: ago(60 * 24 * 2) },
    ],
    submissions: [
      // Mint's landing page: first version sent back, second version waiting for Bom (team owner) to review.
      { id: "s1", task_id: "k7", submitter_id: "u2", version: 1, note: "ปรับสีปุ่มและระยะห่างตาม feedback จากผู้ใช้รอบแรก", links: ["https://www.figma.com/design/devcrew-landing"], files: [{ id: "f1", name: "landing-v1.png", size: 248_000, type: "image/png", preview: mockShot("#3ddc84", 18), stored: false }], status: "revision_requested", created_at: ago(60 * 26), reviewer_id: "u1", reviewed_at: ago(60 * 24), feedback: "ปุ่ม CTA ยังเล็กเกินไปบนมือถือ ขอให้สูงอย่างน้อย 44px และตัวอักษรบนปุ่มเข้มขึ้นอีกนิด" },
      { id: "s2", task_id: "k7", submitter_id: "u2", version: 2, note: "ขยายปุ่มเป็น 48px และเพิ่ม contrast ตัวอักษรบนปุ่มให้ผ่าน AA แล้ว", links: ["https://www.figma.com/design/devcrew-landing"], files: [{ id: "f2", name: "landing-v2.png", size: 263_000, type: "image/png", preview: mockShot("#3ddc84", 30), stored: false }], status: "submitted", created_at: ago(40), reviewer_id: null, reviewed_at: null, feedback: "" },
      // Pond's calendar fix, waiting for review.
      { id: "s3", task_id: "k8", submitter_id: "u3", version: 1, note: "แก้วันที่เลื่อนเมื่อเปลี่ยนเดือน สาเหตุคือ timezone ตอนแปลงวันที่ เพิ่ม test 3 เคสแล้วผ่านทั้งหมด", links: ["https://github.com/devcrew-demo/app/pull/42"], files: [{ id: "f3", name: "calendar-test-report.pdf", size: 182_000, type: "application/pdf", stored: false }], status: "submitted", created_at: ago(30), reviewer_id: null, reviewed_at: null, feedback: "" },
      // Pond's login tests were sent back, so the card sits in "กำลังดำเนินการ" with a ต้องแก้ไข badge.
      { id: "s4", task_id: "k6", submitter_id: "u3", version: 1, note: "เขียน Playwright test ครบ 3 เคส: login, logout และรหัสผ่านผิด", links: ["https://github.com/devcrew-demo/app/pull/39"], files: [], status: "revision_requested", created_at: ago(60 * 20), reviewer_id: "u1", reviewed_at: ago(60 * 5), feedback: "เพิ่มเคสกรอกรหัสผ่านผิด 5 ครั้งแล้วบัญชีถูกล็อกด้วยครับ" },
      // Approved history for the finished tasks.
      { id: "s5", task_id: "k9", submitter_id: "u1", version: 1, note: "สร้าง 8 ตาราง พร้อม foreign key, index และ RLS ทุกตาราง", links: ["https://github.com/devcrew-demo/app/pull/12"], files: [], status: "approved", created_at: day(-5), reviewer_id: "u2", reviewed_at: day(-4), feedback: "เรียบร้อยดี ผ่านครับ" },
      { id: "s6", task_id: "k10", submitter_id: "u3", version: 1, note: "แจ้งเตือนงานที่ใกล้กำหนดส่งผ่านกระดิ่งด้านบน", links: ["https://github.com/devcrew-demo/app/pull/31"], files: [], status: "approved", created_at: day(-3), reviewer_id: "u1", reviewed_at: day(-2), feedback: "" },
      { id: "s7", task_id: "k11", submitter_id: "u5", version: 1, note: "Build 1.0.0 (42) ผ่าน TestFlight แล้ว ส่งเข้า App Store Review เรียบร้อย", links: ["https://github.com/devcrew-demo/mobile/releases/tag/v1.0.0"], files: [{ id: "f4", name: "release-notes.pdf", size: 96_000, type: "application/pdf", stored: false }], status: "approved", created_at: day(-12), reviewer_id: "u1", reviewed_at: day(-11), feedback: "เยี่ยมมาก" },
      { id: "s8", task_id: "k12", submitter_id: "u2", version: 1, note: "Screenshot 6 ภาพ ทั้งขนาด iPhone และ Android", links: ["https://www.figma.com/design/devcrew-store-screens"], files: [], status: "approved", created_at: day(-14), reviewer_id: "u5", reviewed_at: day(-13), feedback: "" },
    ],
    messages: [
      { id: "dm1", sender_id: "u1", recipient_id: "u2", body: "Mint ช่วยส่งไฟล์ Figma หน้า Landing ให้หน่อยได้ไหม", created_at: ago(60 * 3), read_at: ago(60 * 3) },
      { id: "dm2", sender_id: "u2", recipient_id: "u1", body: "ได้เลย เดี๋ยวแชร์ลิงก์ให้ในทีมนะ", created_at: ago(60 * 2 + 50), read_at: ago(60 * 2) },
      { id: "dm3", sender_id: "u2", recipient_id: "u1", body: "ส่งให้แล้ว ลองดูส่วน Hero ก่อน ถ้าโอเคจะทำหน้าอื่นต่อ", created_at: ago(12), read_at: null },
      { id: "dm4", sender_id: "u3", recipient_id: "u1", body: "Bug หน้า Calendar แก้แล้ว รบกวนรีวิวให้หน่อยครับ", created_at: ago(30), read_at: null },
      { id: "dm5", sender_id: "u1", recipient_id: "u4", body: "Fah schema ของ /v2/tasks พร้อมให้รีวิวหรือยัง", created_at: ago(60 * 24), read_at: ago(60 * 23) },
      { id: "dm6", sender_id: "u4", recipient_id: "u1", body: "พร้อมแล้ว อยู่ใน PR #57 เลย", created_at: ago(60 * 22), read_at: ago(60 * 21) },
    ],
    project_messages: [
      { id: "pm1", project_id: "p1", sender_id: "u1", body: "สัปดาห์นี้เน้นหน้า Landing กับระบบ Login ให้เสร็จก่อนนะ", created_at: ago(60 * 5) },
      { id: "pm2", project_id: "p1", sender_id: "u2", body: "รับทราบ Landing น่าจะส่งรีวิวได้วันนี้", created_at: ago(60 * 4 + 40) },
      { id: "pm3", project_id: "p1", sender_id: "u3", body: "ส่ง Calendar ให้รีวิวแล้วครับ ต่อไปจะแก้เทสต์ Login", created_at: ago(25) },
      { id: "pm4", project_id: "p3", sender_id: "u4", body: "ขอเลื่อนคุยเรื่อง pagination เป็นพรุ่งนี้ได้ไหม", created_at: ago(60 * 26) },
      { id: "pm5", project_id: "p3", sender_id: "u1", body: "ได้เลย เจอกันบ่ายสอง", created_at: ago(60 * 25) },
    ],
    project_reads: [
      { project_id: "p1", user_id: "u1", read_at: ago(60 * 4) },
      { project_id: "p3", user_id: "u1", read_at: ago(60 * 25) },
    ],
  };
}
