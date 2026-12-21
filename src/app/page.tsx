"use client";

import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Activity, CalendarDays, KanbanSquare, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/app-shell";
import { useStore } from "@/lib/store";

/* The hero is a tiny live board: one card travels across the columns on its own.
   It shows what the product does faster than any headline could. */
const COLS = ["ต้องทำ", "กำลังทำ", "รอตรวจ", "เสร็จแล้ว"];
const PEOPLE = [{ c: "#c6f432", n: "ภ" }, { c: "#8b7bff", n: "ม" }, { c: "#5cc8ff", n: "ต" }];

function LiveBoard() {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(1);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setStep((s) => (s + 1) % 4), 1800);
    return () => clearInterval(t);
  }, [reduce]);

  const statics: Record<number, string[]> = { 0: ["ทำสไลด์นำเสนอ"], 1: ["API จองห้อง"], 2: [], 3: ["ออกแบบ Database"] };

  return (
    <LayoutGroup>
      <div className="grid grid-cols-2 gap-3 rounded-3xl border border-line bg-panel/80 p-4 shadow-2xl shadow-black/40 backdrop-blur sm:grid-cols-4" aria-hidden>
        {COLS.map((c, i) => (
          <div key={c} className="flex min-h-44 flex-col gap-2 rounded-2xl bg-ink/60 p-2.5">
            <p className="px-1 text-xs font-semibold text-muted">{c}</p>
            {statics[i].map((t) => (
              <div key={t} className="rounded-xl border border-line bg-panel-2 p-3 text-xs">{t}</div>
            ))}
            {step === i && (
              <motion.div layoutId="hero-card" transition={{ type: "spring", stiffness: 220, damping: 26 }}
                className="rounded-xl border border-lime bg-panel-2 p-3 text-xs shadow-lg shadow-lime/10">
                <p className="font-semibold text-text">หน้า Login</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className={i === 3 ? "text-lime" : "text-amber"}>{i === 3 ? "เสร็จแล้ว" : "ส่งพรุ่งนี้"}</span>
                  <span className="grid size-5 place-items-center rounded-full bg-sky text-[10px] font-bold text-ink">ต</span>
                </div>
              </motion.div>
            )}
          </div>
        ))}
      </div>
    </LayoutGroup>
  );
}

const FEATURES = [
  { icon: KanbanSquare, title: "บอร์ดงานที่ลากวางได้", text: "เห็นทันทีว่างานไหนค้าง ใครทำอะไร ลากการ์ดเพื่อเปลี่ยนสถานะ ทุกคนในทีมเห็นพร้อมกัน" },
  { icon: Activity, title: "ประวัติว่าใครทำอะไร", text: "ทุกการสร้าง ย้าย และคอมเมนต์ถูกบันทึก ไม่ต้องย้อนอ่านแชตกลุ่มหาว่าใครส่งงานแล้ว" },
  { icon: CalendarDays, title: "ปฏิทินกำหนดส่งรวม", text: "เดดไลน์จากทุกวิชาและทุกชมรมอยู่ในปฏิทินเดียว งานใกล้ส่งถูกไฮไลต์ให้เห็นก่อน" },
  { icon: ShieldCheck, title: "สิทธิ์ตามบทบาท", text: "เจ้าของ แอดมิน และสมาชิกทำได้ต่างกัน คนนอกทีมมองไม่เห็นข้อมูลของทีมคุณ" },
];

export default function Landing() {
  const { me } = useStore();
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <div className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-x-0 top-0 h-[900px]" aria-hidden />
      <div className="pointer-events-none absolute -top-60 right-[-10%] size-[640px] rounded-full bg-violet/25 blur-[140px]" aria-hidden />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-6 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-2">
          {me ? (
            <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-xl bg-lime px-4 text-sm font-semibold text-ink transition hover:bg-[#d4ff4a]">ไปที่แดชบอร์ด</Link>
          ) : (
            <>
              <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-muted transition hover:text-text">เข้าสู่ระบบ</Link>
              <Link href="/register" className="inline-flex min-h-11 items-center rounded-xl bg-lime px-4 text-sm font-semibold text-ink transition hover:bg-[#d4ff4a]">สมัครฟรี</Link>
            </>
          )}
        </nav>
      </header>

      <main className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <section className="pb-20 pt-12 sm:pt-20">
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }}
            className="max-w-3xl text-[2.6rem] font-bold leading-[1.15] tracking-tight sm:text-6xl">
            {/* Thai has no spaces between words, so phrase breaks are set by hand */}
            <span className="whitespace-nowrap">งานกลุ่มไม่ต้อง</span><wbr />
            <span className="whitespace-nowrap">ตามทวงในแชต</span><wbr />
            <span className="whitespace-nowrap">อีกต่อไป</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease }}
            className="mt-6 max-w-xl text-lg text-muted">
            CampusCrew รวมงาน เดดไลน์ และคนในทีมไว้ที่เดียว สำหรับกลุ่มโปรเจกต์ ชมรม และทีมจัดกิจกรรมในมหาวิทยาลัย
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2, ease }} className="mt-9 flex flex-wrap items-center gap-4">
            <Link href={me ? "/dashboard" : "/login"} className="inline-flex min-h-12 items-center rounded-xl bg-lime px-6 font-semibold text-ink transition hover:bg-[#d4ff4a] active:scale-[0.97]">
              ลองใช้งานเดโม
            </Link>
            <div className="flex items-center gap-3 text-sm text-muted">
              <div className="flex -space-x-2">{PEOPLE.map((p) => <span key={p.n} style={{ background: p.c }} className="grid size-8 place-items-center rounded-full text-sm font-bold text-ink ring-2 ring-ink">{p.n}</span>)}</div>
              ไม่ต้องติดตั้ง เปิดในเบราว์เซอร์ได้เลย
            </div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 40, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.9, delay: 0.3, ease }} className="mt-16">
            <LiveBoard />
          </motion.div>
        </section>

        <section aria-labelledby="feat-h" className="border-t border-line py-20">
          <h2 id="feat-h" className="max-w-xl text-3xl font-bold sm:text-4xl">ทุกอย่างที่ทีมนักศึกษาต้องใช้ ไม่มีส่วนเกิน</h2>
          <div className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <motion.div key={title} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 0.5, delay: (i % 2) * 0.08, ease }} className="flex gap-4">
                <Icon className="mt-1 size-6 shrink-0 text-lime" aria-hidden />
                <div>
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-1.5 text-muted">{text}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="mb-20 rounded-3xl border border-line bg-violet-soft/60 px-8 py-14 text-center">
          <h2 className="text-3xl font-bold">เริ่มจากทีมแรกของคุณ</h2>
          <p className="mx-auto mt-3 max-w-md text-muted">สร้างทีม เชิญเพื่อน แล้วเพิ่มงานแรกได้ภายในหนึ่งนาที</p>
          <Link href={me ? "/teams" : "/register"} className="mt-8 inline-flex min-h-12 items-center rounded-xl bg-lime px-6 font-semibold text-ink transition hover:bg-[#d4ff4a]">สร้างทีม</Link>
        </section>
      </main>

      <footer className="relative border-t border-line py-8 text-center text-sm text-muted">
        CampusCrew · โปรเจกต์ Portfolio — Next.js, TypeScript, Tailwind CSS
      </footer>
    </div>
  );
}
