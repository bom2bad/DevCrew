import { z } from "zod";

// Shared schemas: the same rules would run on the server (API route / Supabase function)
// so the client and the backend can never disagree about what is valid.

export const loginSchema = z.object({
  email: z.email("รูปแบบอีเมลไม่ถูกต้อง"),
  password: z.string().min(6, "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร"),
});

export const registerSchema = loginSchema.extend({
  username: z.string().trim().min(2, "ชื่อต้องมีอย่างน้อย 2 ตัวอักษร").max(30, "ชื่อยาวเกิน 30 ตัวอักษร"),
});

export const teamSchema = z.object({
  name: z.string().trim().min(3, "ชื่อทีมต้องมีอย่างน้อย 3 ตัวอักษร").max(60),
  description: z.string().trim().max(200, "คำอธิบายยาวเกิน 200 ตัวอักษร"),
});

export const projectSchema = z.object({
  name: z.string().trim().min(3, "ชื่อโปรเจกต์ต้องมีอย่างน้อย 3 ตัวอักษร").max(80),
  description: z.string().trim().max(300),
  deadline: z.string().min(1, "กรุณาเลือกวันกำหนดส่ง"),
});

export const taskSchema = z.object({
  title: z.string().trim().min(3, "ชื่องานต้องมีอย่างน้อย 3 ตัวอักษร").max(120),
  description: z.string().trim().max(500),
  priority: z.enum(["low", "medium", "high"]),
  due_date: z.string().min(1, "กรุณาเลือกวันกำหนดส่ง"),
  assignee_id: z.string().nullable(),
});

export const commentSchema = z.object({
  content: z.string().trim().min(1, "พิมพ์ความคิดเห็นก่อนส่ง").max(500),
});

/** Turns a Zod error into { field: firstMessage } for inline form errors. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/* ---------- Work submission ---------- */
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB, same as the storage bucket limit
export const ALLOWED_EXT = ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "zip", "png", "jpg", "jpeg", "gif", "webp", "txt", "md"];

export const submissionSchema = z
  .object({
    note: z.string().trim().min(5, "อธิบายสิ่งที่ส่งอย่างน้อย 5 ตัวอักษร").max(1000, "รายละเอียดยาวเกิน 1,000 ตัวอักษร"),
    links: z.array(z.url({ protocol: /^https?$/, error: "ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://" })).max(5, "แนบลิงก์ได้ไม่เกิน 5 ลิงก์"),
    fileCount: z.number().max(5, "แนบไฟล์ได้ไม่เกิน 5 ไฟล์"),
  })
  .refine((v) => v.links.length > 0 || v.fileCount > 0, { message: "แนบไฟล์หรือลิงก์อย่างน้อย 1 อย่าง", path: ["attachments"] });

export const reviewSchema = z.object({
  feedback: z.string().trim().max(1000, "ความคิดเห็นยาวเกิน 1,000 ตัวอักษร"),
});
