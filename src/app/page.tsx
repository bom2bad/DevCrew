"use client";

import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Activity, Clock3, GitPullRequest, ShieldCheck, SquareKanban } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo, Mascot } from "@/components/brand";
import { ThemeToggle } from "@/components/topbar";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/* The hero shows the product working: one card travels across the board on its own. */
const COLS = [
  { label: "รอดำเนินการ", pill: "bg-accent/15 text-accent-fg" },
  { label: "กำลังดำเนินการ", pill: "bg-accent/15 text-accent-fg" },
  { label: "รอรีวิว", pill: "bg-warn/15 text-warn-fg" },
  { label: "เสร็จสิ้น", pill: "bg-brand/15 text-brand-fg" },
];
const STATIC_CARDS: Record<number, { t: string; c: string; p: string; pc: string }[]> = {
  0: [{ t: "ออกแบบหน้า Landing Page", c: "#c4b5fd", p: "ปานกลาง", pc: "bg-warn/14 text-warn-fg" }],
  1: [{ t: "เชื่อมต่อ API กับ Supabase", c: "#86efac", p: "ด่วน", pc: "bg-danger/14 text-danger-fg" }],
  2: [],
  3: [{ t: "ตั้งค่า Database Schema", c: "#86efac", p: "ปานกลาง", pc: "bg-warn/14 text-warn-fg" }],
};

const HERO_TASK = "เขียน E2E test ระบบ Login";

function MiniCard({ t, c, p, pc, highlight, done }: { t: string; c: string; p: string; pc: string; highlight?: boolean; done?: boolean }) {
  return (
    <div className={cn("rounded-xl border bg-panel p-3 text-xs", highlight ? "border-brand/70 shadow-lg shadow-brand/10" : "border-line")}>
      <p className={cn("font-medium text-text", done && "text-muted line-through")}>{t}</p>
      <p className="text-muted">DevCrew Web App</p>
      <div className="mt-2 flex items-center gap-1.5">
        <span className="grid size-5 place-items-center rounded-full text-[10px] font-bold text-[#1b1530]" style={{ background: c }}>{t === HERO_TASK ? "P" : "B"}</span>
        <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", pc)}>{p}</span>
      </div>
    </div>
  );
}

function LiveBoard() {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(1);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setStep((s) => (s + 1) % 4), 1900);
    return () => clearInterval(t);
  }, [reduce]);

  return (
    <LayoutGroup>
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-line bg-panel p-4 shadow-2xl shadow-black/30 sm:grid-cols-4" aria-hidden>
        {COLS.map((c, i) => (
          <div key={c.label} className="flex min-h-48 flex-col gap-2 rounded-xl bg-panel-2 p-2.5">
            <span className={cn("w-fit rounded-full px-2 py-0.5 text-[11px] font-medium", c.pill)}>● {c.label}</span>
            {STATIC_CARDS[i].map((s) => <MiniCard key={s.t} {...s} done={i === 3} />)}
            {step === i && (
              <motion.div layoutId="hero-card" transition={{ type: "spring", stiffness: 220, damping: 26 }}>
                <MiniCard t={HERO_TASK} c="#fdba74" p="ปานกลาง" pc="bg-warn/14 text-warn-fg" highlight done={i === 3} />
              </motion.div>
            )}
          </div>
        ))}
      </div>
    </LayoutGroup>
  );
}

const FEATURES = [
  { icon: SquareKanban, title: "บอร์ดงานของทั้งทีม", text: "เห็นทันทีว่างานไหนค้างและใครทำอะไร ลากการ์ดหรือกด ⋮ เพื่อเปลี่ยนสถานะ พร้อมปฏิทินเดดไลน์ทุกโปรเจกต์" },
  { icon: GitPullRequest, title: "รีวิวก่อนปิดงาน", text: "แนบลิงก์ PR, Figma หรือไฟล์ แล้วรับ feedback เป็นรอบๆ งานจะ “เสร็จ” ได้ก็ต่อเมื่อผ่านรีวิวแล้ว" },
  { icon: Activity, title: "ประวัติว่าใครทำอะไร", text: "ทุกการสร้าง ย้าย รีวิว และคอมเมนต์ถูกบันทึก ไม่ต้องย้อนไล่อ่านแชต" },
  { icon: ShieldCheck, title: "สิทธิ์ตามบทบาท", text: "Owner, Admin และ Member ทำได้ต่างกัน บังคับด้วย Row Level Security คนนอกทีมมองไม่เห็นข้อมูลของทีม" },
];

export default function Landing() {
  const { me } = useStore();
  const ease = [0.22, 1, 0.36, 1] as const;
  const cta = me ? "/dashboard" : "/login";

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-72 right-[-15%] size-[720px] rounded-full bg-accent/25 blur-[150px]" aria-hidden />
      <div className="pointer-events-none absolute -left-40 top-40 size-[420px] rounded-full bg-brand/10 blur-[140px]" aria-hidden />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-6 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-2">
          <ThemeToggle />
          {me ? (
            <Link href="/dashboard" className="btn-glow inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-[#0c1a12] transition hover:brightness-110">ไปที่หน้าหลัก</Link>
          ) : (
            <>
              <Link href="/login" className="hidden min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-muted transition hover:text-text sm:inline-flex">เข้าสู่ระบบ</Link>
              <Link href="/register" className="btn-glow inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-[#0c1a12] transition hover:brightness-110">สมัครฟรี</Link>
            </>
          )}
        </nav>
      </header>

      <main className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <section className="grid items-center gap-10 pb-16 pt-10 md:grid-cols-[1.3fr_1fr] md:pt-16">
          <div>
            <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }}
              className="text-[2.5rem] font-bold leading-[1.2] tracking-tight sm:text-[3.4rem]">
              {/* Thai has no spaces between words, so phrase breaks are set by hand */}
              <span className="whitespace-nowrap">จากงานแรก</span><wbr />
              <span className="whitespace-nowrap">จนผ่านรีวิว</span><wbr />
              <span className="whitespace-nowrap">จบในบอร์ดเดียว</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease }} className="mt-5 max-w-lg text-lg text-muted">
              DevCrew รวมงาน การรีวิว และคนในทีมไว้ที่เดียว สำหรับทีมพัฒนาซอฟต์แวร์ ฟรีแลนซ์ และ side project
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2, ease }} className="mt-8 flex flex-wrap items-center gap-4">
              <Link href={cta} className="btn-glow inline-flex min-h-12 items-center rounded-xl bg-brand px-6 font-semibold text-[#0c1a12] transition hover:brightness-110 active:scale-[0.97]">ลองใช้งานเดโม</Link>
              <span className="flex items-center gap-2 text-sm text-muted"><Clock3 className="size-4 text-brand-fg" aria-hidden />ไม่ต้องติดตั้ง เปิดในเบราว์เซอร์ได้เลย</span>
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.15, ease }} className="mx-auto hidden w-full max-w-xs md:block">
            <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}><Mascot /></motion.div>
          </motion.div>
        </section>

        <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.3, ease }}>
          <LiveBoard />
        </motion.div>

        <section aria-labelledby="feat-h" className="py-20">
          <h2 id="feat-h" className="max-w-xl text-3xl font-bold sm:text-4xl">ทุกอย่างที่ทีมเดฟต้องใช้ ไม่มีส่วนเกิน</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <motion.div key={title} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 0.5, delay: (i % 2) * 0.08, ease }}
                className="flex gap-4 rounded-2xl border border-line bg-panel p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand/12 text-brand-fg"><Icon className="size-5" aria-hidden /></span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-muted">{text}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="hero-glow mb-20 rounded-3xl border border-line px-8 py-14 text-center">
          <h2 className="text-3xl font-bold">เริ่มจากทีมแรกของคุณ</h2>
          <p className="mx-auto mt-3 max-w-md text-muted">สร้างทีม เชิญเพื่อนร่วมทีม แล้วเพิ่มงานแรกได้ภายในหนึ่งนาที</p>
          <Link href={me ? "/projects" : "/register"} className="btn-glow mt-8 inline-flex min-h-12 items-center rounded-xl bg-brand px-6 font-semibold text-[#0c1a12] transition hover:brightness-110">สร้างทีม</Link>
        </section>
      </main>

      <footer className="relative border-t border-line py-8 text-center text-sm text-muted">
        DevCrew · โปรเจกต์ Portfolio — Next.js, TypeScript, Tailwind CSS, Supabase
      </footer>
    </div>
  );
}
