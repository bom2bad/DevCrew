# Skills ที่ติดตั้งในโปรเจกต์นี้

Claude Code โหลด skill จากโฟลเดอร์ `.claude/skills/` อัตโนมัติเมื่อเปิดโปรเจกต์นี้

| Skill | มาจาก | ใช้ทำอะไร |
|---|---|---|
| ui-ux-pro-max, design-system, ui-styling, design, brand, banner-design, slides | github.com/nextlevelbuilder/ui-ux-pro-max-skill (MIT) | ฐานข้อมูลสไตล์ สี ฟอนต์ กฎ UX และ animation |
| frontend-design, theme-factory, webapp-testing, web-artifacts-builder | github.com/anthropics/skills | หลักการออกแบบหน้าเว็บ ธีม และทดสอบเว็บด้วย Playwright |

ui-ux-pro-max ต้องมี Python 3 สำหรับสคริปต์ค้นหา:
`python3 .claude/skills/ui-ux-pro-max/scripts/search.py "<คำค้น>" --design-system`
