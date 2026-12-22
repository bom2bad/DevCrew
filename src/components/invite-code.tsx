"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { isOnServer, useStore } from "@/lib/store";
import { supabase, teamError } from "@/lib/supabase";
import { useToast } from "./providers";
import { Button } from "./ui";

/** The team's join code. Only owners and admins can read it (RLS on team_invites). Demo teams keep theirs in this browser. */
export function InviteCode({ teamId }: { teamId: string }) {
  const toast = useToast();
  const { db, dispatch } = useStore();
  const online = isOnServer(teamId);
  const [serverCode, setServerCode] = useState("");
  const code = online ? serverCode : db.teams.find((t) => t.id === teamId)?.invite_code ?? "";
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  useEffect(() => {
    if (!online) return;
    supabase.from("team_invites").select("code").eq("team_id", teamId).single()
      .then(({ data, error }) => (error ? toast(teamError(error), true) : setServerCode(data.code)));
  }, [online, teamId, toast]);

  const shown = code && `${code.slice(0, 4)}-${code.slice(4)}`;

  const copy = () => navigator.clipboard.writeText(shown).then(() => { setCopied(true); toast("คัดลอกโค้ดแล้ว"); }, () => toast("คัดลอกไม่ได้ เลือกโค้ดแล้วคัดลอกเอง", true));

  const reset = async () => {
    if (online) {
      setBusy(true);
      const { data, error } = await supabase.rpc("reset_invite_code", { p_team: teamId });
      setBusy(false);
      if (error) return toast(teamError(error), true);
      setServerCode(data);
    } else dispatch({ type: "resetInviteCode", teamId });
    setCopied(false);
    toast("สร้างโค้ดใหม่แล้ว โค้ดเดิมใช้ไม่ได้แล้ว");
  };

  return (
    <section aria-label="โค้ดเชิญ" className="mb-5 rounded-xl border border-line bg-base p-4">
      <p className="text-sm font-semibold">โค้ดเชิญเข้าทีม</p>
      <p aria-live="polite" className="my-2 select-all font-mono text-2xl font-bold tracking-widest text-brand-fg">{shown || "····-····"}</p>
      <p className="text-xs text-muted">ส่งให้เพื่อนใส่ในหน้าโปรเจกต์ ใครมีโค้ดนี้จะเข้าทีมเป็นสมาชิกได้ ถ้าโค้ดหลุดให้สร้างใหม่{!online && " · ทีมนี้อยู่ในเบราว์เซอร์นี้เท่านั้น เพื่อนที่ใช้เครื่องอื่นจึงยังใช้โค้ดนี้ไม่ได้"}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={!code} onClick={copy}>
          <AnimatePresence initial={false} mode="wait">
            <motion.span key={copied ? "check" : "copy"} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.4 }} transition={{ duration: 0.12 }}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </motion.span>
          </AnimatePresence>
          คัดลอก
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={!code || busy} onClick={reset}><RefreshCw className="size-4" />สร้างโค้ดใหม่</Button>
      </div>
    </section>
  );
}
