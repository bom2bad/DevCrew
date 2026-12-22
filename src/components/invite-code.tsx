"use client";

import { Copy, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase, teamError } from "@/lib/supabase";
import { useToast } from "./providers";
import { Button } from "./ui";

/** The team's join code. Only owners and admins can read it (RLS on team_invites). */
export function InviteCode({ teamId }: { teamId: string }) {
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from("team_invites").select("code").eq("team_id", teamId).single()
      .then(({ data, error }) => (error ? toast(teamError(error)) : setCode(data.code)));
  }, [teamId, toast]);

  const shown = code && `${code.slice(0, 4)}-${code.slice(4)}`;

  const copy = () => navigator.clipboard.writeText(shown).then(() => toast("คัดลอกโค้ดแล้ว"), () => toast("คัดลอกไม่ได้ เลือกโค้ดแล้วคัดลอกเอง"));

  const reset = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("reset_invite_code", { p_team: teamId });
    setBusy(false);
    if (error) return toast(teamError(error));
    setCode(data);
    toast("สร้างโค้ดใหม่แล้ว โค้ดเดิมใช้ไม่ได้แล้ว");
  };

  return (
    <section aria-label="โค้ดเชิญ" className="mb-5 rounded-xl border border-line bg-base p-4">
      <p className="text-sm font-semibold">โค้ดเชิญเข้าทีม</p>
      <p aria-live="polite" className="my-2 select-all font-mono text-2xl font-bold tracking-widest text-brand-fg">{shown || "····-····"}</p>
      <p className="text-xs text-muted">ส่งให้เพื่อนใส่ในหน้าโปรเจกต์ ใครมีโค้ดนี้จะเข้าทีมเป็นสมาชิกได้ ถ้าโค้ดหลุดให้สร้างใหม่</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={!code} onClick={copy}><Copy className="size-4" />คัดลอก</Button>
        <Button type="button" size="sm" variant="ghost" disabled={!code || busy} onClick={reset}><RefreshCw className="size-4" />สร้างโค้ดใหม่</Button>
      </div>
    </section>
  );
}
