"use client";

import { motion } from "motion/react";
import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader, Panel, PanelTitle } from "@/components/ui";
import { MonthCalendar, useCalendarItems } from "@/components/widgets";
import { cn, daysUntil, dueLabel, sameDay } from "@/lib/utils";

const LEGEND = [
  { color: "var(--accent)", label: "งานทั่วไป" },
  { color: "var(--danger)", label: "งานด่วน" },
  { color: "var(--warn)", label: "รอรีวิว" },
  { color: "var(--brand)", label: "ส่งโปรเจกต์" },
  { color: "var(--muted)", label: "เสร็จแล้ว" },
];

export default function CalendarPage() {
  const items = useCalendarItems();
  const [selected, setSelected] = useState(() => new Date());
  const dayItems = items.filter((it) => sameDay(new Date(it.date), selected));
  const upcoming = items
    .filter((it) => !it.done && daysUntil(it.date) >= 0 && daysUntil(it.date) <= 7)
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <>
      <PageHeader title="ปฏิทิน" sub="กำหนดส่งงานและโปรเจกต์ของทุกทีมในที่เดียว" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel>
          <PanelTitle icon={<CalendarDays />}>ปฏิทินกำหนดส่ง</PanelTitle>
          <MonthCalendar items={items} selected={selected} onSelect={setSelected} size="lg" />
          <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
            {LEGEND.map((l) => <li key={l.label} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: l.color }} />{l.label}</li>)}
          </ul>
        </Panel>

        <div className="flex flex-col gap-5">
          <Panel aria-live="polite">
            <h2 className="mb-4 text-lg font-semibold">{selected.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long" })}</h2>
            {dayItems.length ? (
              <ul className="flex flex-col gap-2">
                {dayItems.map((it, i) => (
                  <motion.li key={it.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                    <Link href={it.href} className="flex items-center gap-2.5 rounded-lg bg-panel-2 px-3 py-2.5 text-sm transition hover:translate-x-0.5">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: it.color }} aria-hidden />
                      <span className={cn(it.done && "text-muted line-through")}>{it.title}</span>
                    </Link>
                  </motion.li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">ไม่มีกำหนดส่งในวันนี้</p>}
          </Panel>

          <Panel>
            <h2 className="mb-4 text-lg font-semibold">7 วันข้างหน้า</h2>
            {upcoming.length ? (
              <ul className="flex flex-col">
                {upcoming.map((it, i) => (
                  <li key={it.id} className={cn(i > 0 && "border-t border-line")}>
                    <Link href={it.href} className="flex items-center gap-3 py-2.5 text-sm hover:text-brand-fg">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: it.color }} aria-hidden />
                      <span className="flex-1 truncate">{it.title}</span>
                      <span className={cn("shrink-0 text-xs", daysUntil(it.date) <= 1 ? "text-warn-fg" : "text-muted")}>{dueLabel(it.date)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">ไม่มีกำหนดส่งในสัปดาห์นี้</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}
