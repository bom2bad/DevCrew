# CampusCrew

**Your campus. Your team. One workspace.**
แพลตฟอร์มจัดการโปรเจกต์และกิจกรรมสำหรับนักศึกษา ชมรม และทีมงานมหาวิทยาลัย

> โปรเจกต์ Portfolio สำหรับสมัครฝึกงานตำแหน่ง Full Stack Developer

## ฟีเจอร์ที่ใช้งานได้ในเวอร์ชันนี้

- **เข้าสู่ระบบ / สมัครสมาชิก** พร้อม validation ทั้งฟอร์ม และปุ่ม "ลองใช้งานด้วยบัญชีเดโม"
- **Protected routes**: ถ้ายังไม่เข้าสู่ระบบจะถูกพากลับไปหน้า `/login`
- **หน้าหลัก**: ทักทายพร้อมงานที่ใกล้กำหนดที่สุด การ์ดสถิติพร้อม sparkline กระดานงาน โปรเจกต์ของฉัน ปฏิทินกำหนดส่ง และกิจกรรมล่าสุด
- **ธีมมืด / สว่าง**: สลับได้จากแถบบน ระบบจำค่าไว้และไม่กระพริบตอนเปิดหน้า
- **ค้นหาทั่วทั้งแอป (Ctrl K)** และ **กระดิ่งแจ้งเตือน** งานของฉันที่ใกล้กำหนด
- **Team management**: สร้างทีม เชิญสมาชิกด้วยอีเมล และกำหนดบทบาท Owner / Admin / Member
- **Kanban board**: ลากวางการ์ดได้ทั้งเมาส์ ทัชสกรีน และคีย์บอร์ด หรือกดปุ่ม ⋮ เพื่อย้ายสถานะ เพิ่มงานจากแต่ละคอลัมน์ ค้นหา กรองตามโปรเจกต์ และกรองเฉพาะ "งานของฉัน"
- **แท็บโปรเจกต์ "กำลังทำ / เสร็จแล้ว"** ในหน้าโปรเจกต์: โปรเจกต์ย้ายไปแท็บเสร็จแล้วเองเมื่อทุกงานเสร็จ การ์ดบอกวันที่เสร็จ และบอกว่าส่งทันกำหนดหรือไม่
- **ลบโปรเจกต์และทีม**: ต้องพิมพ์ชื่อเพื่อยืนยัน และบอกก่อนว่าจะมีอะไรถูกลบไปด้วย เจ้าของและแอดมินลบโปรเจกต์ได้ ส่วนทีมลบได้เฉพาะเจ้าของ
- **Task drawer**: แก้สถานะ ผู้รับผิดชอบ ความสำคัญ และกำหนดส่ง พร้อมคอมเมนต์
- **ส่งงานและตรวจงาน**: ทำงานเสร็จแล้วกด "ส่งงานให้ตรวจ" แนบไฟล์ (PDF, DOCX, ZIP, PNG ฯลฯ ไม่เกิน 10 MB) และลิงก์ GitHub / Google Drive พร้อมรายละเอียด หัวหน้าทีมเปิดดูไฟล์ ดูภาพตัวอย่าง แล้วกด "อนุมัติ" หรือ "ขอให้แก้ไข" พร้อมความคิดเห็น ทุกครั้งที่ส่งเก็บเป็นเวอร์ชัน (ครั้งที่ 1, 2, 3…) ดูประวัติย้อนหลังได้ งานจะ "เสร็จสิ้น" ได้ก็ต่อเมื่อผ่านการอนุมัติแล้วเท่านั้น มีหน้า /reviews รวมงานที่รอตรวจ และป้าย "รอคุณตรวจ / ต้องแก้ไข" บนการ์ด
- **แชทส่วนตัว**: คุยแบบหนึ่งต่อหนึ่งกับเพื่อนที่อยู่ทีมเดียวกัน มีจำนวนข้อความที่ยังไม่อ่านบนเมนูและกระดิ่ง สถานะ "ส่งแล้ว / อ่านแล้ว" และ Enter เพื่อส่ง (Shift+Enter ขึ้นบรรทัดใหม่)
- **ตำแหน่ง (Role) ในโปรไฟล์**: เช่น Developer, Designer, QA แสดงใต้ชื่อในทีมและในแชท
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
│       ├── dashboard/        หน้าหลัก
│       ├── board/            กระดานงานรวมทุกโปรเจกต์
│       ├── projects/         รายการโปรเจกต์และทีม, projects/[id] = บอร์ดของโปรเจกต์
│       ├── teams/[id]/       สมาชิกและบทบาทในทีม
│       ├── calendar/
│       ├── reviews/          ตรวจงาน: รอฉันตรวจ / งานที่ฉันส่ง
│       ├── chat/             แชทส่วนตัว (/chat?u=<id>)
│       ├── activity/         กิจกรรมล่าสุด กรองตามทีม
│       └── settings/
├── components/               ui, brand (โลโก้ + มาสคอต), app-shell, topbar, widgets,
│                             kanban, task-form, task-drawer, submission, activity-feed, auth-form
└── lib/
    ├── types.ts              Type ที่ตรงกับตารางในฐานข้อมูล
    ├── store.tsx             Reducer + ตรวจสิทธิ์ + activity log + localStorage
    ├── validations.ts        Zod schemas
    ├── file-store.ts         เก็บไฟล์ที่ส่งไว้ใน IndexedDB (แทน Supabase Storage ในเดโม)
    ├── seed.ts               ข้อมูลตัวอย่าง (วันที่คำนวณจากวันปัจจุบัน)
    └── utils.ts
supabase/schema.sql           10 ตาราง, foreign keys, indexes, RLS, ฟังก์ชัน workflow, Storage bucket
docs/PRESENTATION.md          สรุปแนวคิดและเหตุผลการตัดสินใจ (สำหรับนำเสนอ)
```

## Roadmap (ขั้นต่อไป)

- [ ] เชื่อม Supabase Auth และเปลี่ยนจาก `store.tsx` ไปใช้ query จริง (ทุก action ใน reducer มีคู่ของมันในตารางอยู่แล้ว)
- [ ] Upload รูปโปรไฟล์ไปที่ Supabase Storage
- [ ] Realtime: ให้บอร์ดอัปเดตเองเมื่อเพื่อนในทีมย้ายการ์ด
- [ ] E2E test ด้วย Playwright (A สร้างทีม → เชิญ B → B สร้างงาน → คนนอกทีมเปิดดูไม่ได้)
- [ ] Deploy ขึ้น Vercel และใส่ภาพหน้าจอลงใน README
