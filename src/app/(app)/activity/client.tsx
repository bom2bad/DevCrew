"use client";

import { Zap } from "lucide-react";
import { useState } from "react";
import { ActivityFeed } from "@/components/activity-feed";
import { PageHeader, Panel, PanelTitle } from "@/components/ui";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function ActivityPage() {
  const { db, myTeamIds } = useStore();
  const [team, setTeam] = useState("all");
  const teams = db.teams.filter((t) => myTeamIds.includes(t.id));
  const chip = (active: boolean) => cn("min-h-9 cursor-pointer whitespace-nowrap rounded-lg px-3 text-sm font-medium transition", active ? "bg-brand/15 text-brand-fg" : "text-muted hover:text-text");

  return (
    <>
      <PageHeader title="กิจกรรมล่าสุด" sub="ใครสร้าง ย้าย หรือคอมเมนต์อะไร ในทุกทีมของคุณ" />
      <Panel className="max-w-3xl">
        <PanelTitle icon={<Zap />}>ประวัติการทำงาน</PanelTitle>
        <div role="group" aria-label="กรองตามทีม" className="mb-3 flex w-fit max-w-full overflow-x-auto rounded-xl border border-line p-1">
          <button aria-pressed={team === "all"} onClick={() => setTeam("all")} className={chip(team === "all")}>ทุกทีม</button>
          {teams.map((t) => <button key={t.id} aria-pressed={team === t.id} onClick={() => setTeam(t.id)} className={chip(team === t.id)}>{t.name}</button>)}
        </div>
        <ActivityFeed key={team} teamIds={team === "all" ? myTeamIds : [team]} limit={50} showTeam />
      </Panel>
    </>
  );
}
