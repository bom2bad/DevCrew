"use client";

import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button, inputClass, Modal } from "./ui";

/**
 * Confirmation for deletes that take other data with them.
 * The user types the exact name, so a stray click can never wipe a team.
 */
export function ConfirmDelete({ open, onClose, title, name, consequences, onConfirm }: {
  open: boolean;
  onClose: () => void;
  title: string;
  name: string;
  consequences: string[];
  onConfirm: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {/* Remounts on every open (Modal renders children only while open), so the input starts empty. */}
      <ConfirmBody name={name} consequences={consequences} onConfirm={onConfirm} onClose={onClose} />
    </Modal>
  );
}

function ConfirmBody({ name, consequences, onConfirm, onClose }: { name: string; consequences: string[]; onConfirm: () => void; onClose: () => void }) {
  const [typed, setTyped] = useState("");
  const ok = typed.trim() === name;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) onConfirm(); }} className="flex flex-col gap-4">
      <div className="flex gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger-fg" aria-hidden />
        <div>
          <p className="font-semibold text-danger-fg">ลบแล้วกู้คืนไม่ได้</p>
          <ul className="mt-1 list-disc pl-4 text-muted">{consequences.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      </div>
      <label className="text-sm">
        พิมพ์ <span className="select-all rounded bg-panel-2 px-1.5 py-0.5 font-semibold">{name}</span> เพื่อยืนยัน
        <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} className={`${inputClass} mt-2`} aria-label="พิมพ์ชื่อเพื่อยืนยันการลบ" />
      </label>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>ยกเลิก</Button>
        <Button type="submit" variant="danger" disabled={!ok} className="border-danger bg-danger text-white hover:bg-danger/90">ลบถาวร</Button>
      </div>
    </form>
  );
}
