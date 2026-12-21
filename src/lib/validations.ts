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
