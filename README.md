# CampusCrew

**Your campus. Your team. One workspace.**
แพลตฟอร์มจัดการโปรเจกต์และกิจกรรมสำหรับนักศึกษา ชมรม และทีมงานมหาวิทยาลัย

> โปรเจกต์ Portfolio สำหรับสมัครฝึกงานตำแหน่ง Full Stack Developer

## ฟีเจอร์ที่ใช้งานได้ในเวอร์ชันนี้

- **เข้าสู่ระบบ / สมัครสมาชิก** พร้อม validation ทั้งฟอร์ม และปุ่ม "ลองใช้งานด้วยบัญชีเดโม"
- **Protected routes**: ถ้ายังไม่เข้าสู่ระบบจะถูกพากลับไปหน้า `/login`
- **Dashboard**: สถิติ (นับเลขแบบ animate) งานถัดไปของฉันเรียงตามกำหนดส่ง ความคืบหน้าแต่ละโปรเจกต์ และ Activity Feed
- **Team management**: สร้างทีม เชิญสมาชิกด้วยอีเมล และกำหนดบทบาท Owner / Admin / Member
- **Kanban board**: ลากวางการ์ดได้ทั้งเมาส์ ทัชสกรีน และคีย์บอร์ด ค้นหางาน และกรองเฉพาะ "งานของฉัน"
- **Task drawer**: แก้สถานะ ผู้รับผิดชอบ ความสำคัญ และกำหนดส่ง พร้อมคอมเมนต์
- **Calendar**: ปฏิทินรวมกำหนดส่งของงานและโปรเจกต์จากทุกทีม
- **Activity log**: บันทึกว่าใครสร้าง ย้าย ลบ หรือคอมเมนต์อะไร
- **สิทธิ์ตามบทบาท**: ตรวจทุก action ใน store ตามกฎชุดเดียวกับ RLS ใน `supabase/schema.sql`
- **Responsive**: บนมือถือมี bottom navigation และบอร์ดเลื่อนแนวนอนได้แบบ snap
- **Accessibility**: มี focus ring, label บนทุก input, เคารพการตั้งค่า `prefers-reduced-motion` และใช้สีที่ contrast ผ่าน AA

## Tech stack

| ส่วน | เทคโนโลยี |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4 (ใช้ design tokens ใน `globals.css`) |
| Animation | Motion (Framer Motion) |
| Drag & drop | @dnd-kit/core |
| Validation | Zod (มี schema ชุดเดียวใช้ร่วมกันได้ทั้ง client และ server) |
| Icons | lucide-react |
| Database (ออกแบบไว้แล้ว) | PostgreSQL / Supabase + Row Level Security (`supabase/schema.sql`) |

## การรันบนเครื่อง

```bash
npm install
npm run dev
# เปิด http://localhost:3000 แล้วกด "ลองใช้งานเดโม"
```

## โครงสร้างโปรเจกต์

```
src/
├── app/
│   ├── page.tsx              Landing page
│   ├── (auth)/login, register
│   └── (app)/                ส่วนที่ต้องเข้าสู่ระบบก่อน (layout มี AppShell + auth guard)
│       ├── dashboard/
│       ├── teams/ , teams/[id]/
│       ├── projects/[id]/    Kanban board
│       ├── calendar/
│       └── settings/
├── components/               ui, app-shell, kanban, task-drawer, activity-feed, auth-form
└── lib/
    ├── types.ts              Type ที่ตรงกับตารางในฐานข้อมูล
    ├── store.tsx             Reducer + ตรวจสิทธิ์ + activity log + localStorage
    ├── validations.ts        Zod schemas
    ├── seed.ts               ข้อมูลตัวอย่าง (วันที่คำนวณจากวันปัจจุบัน)
    └── utils.ts
supabase/schema.sql           7 ตาราง, foreign keys, indexes, RLS policies
docs/PRESENTATION.md          สรุปแนวคิดและเหตุผลการตัดสินใจ (สำหรับนำเสนอ)
```

## Roadmap (ขั้นต่อไป)

- [ ] เชื่อม Supabase Auth และเปลี่ยนจาก `store.tsx` ไปใช้ query จริง (ทุก action ใน reducer มีคู่ของมันในตารางอยู่แล้ว)
- [ ] Upload รูปโปรไฟล์ไปที่ Supabase Storage
- [ ] Realtime: ให้บอร์ดอัปเดตเองเมื่อเพื่อนในทีมย้ายการ์ด
- [ ] E2E test ด้วย Playwright (A สร้างทีม → เชิญ B → B สร้างงาน → คนนอกทีมเปิดดูไม่ได้)
- [ ] Deploy ขึ้น Vercel และใส่ภาพหน้าจอลงใน README
