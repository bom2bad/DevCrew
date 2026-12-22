"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useState } from "react";
import { StoreProvider } from "@/lib/store";

type Toast = { id: number; text: string; failed?: boolean };
const ToastContext = createContext<(text: string, failed?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function Providers({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((text: string, failed?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, failed }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), failed ? 5000 : 2800);
  }, []);

  const onSaveError = useCallback(() => push("บันทึกไม่สำเร็จ พื้นที่ในเบราว์เซอร์อาจเต็ม การเปลี่ยนแปลงล่าสุดจะหายเมื่อปิดหน้านี้", true), [push]);

  return (
    // reducedMotion="user": every motion animation is skipped automatically
    // when the OS "reduce motion" setting is on.
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 380, damping: 32 }}>
      <StoreProvider onSaveError={onSaveError}>
        <ToastContext.Provider value={push}>
          {children}
          <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-[60] flex flex-col items-center gap-2">
            <AnimatePresence>
              {toasts.map((t) => (
                <motion.div
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: -16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.96 }}
                  className="flex items-center gap-2 rounded-3xl border border-line bg-panel-2 px-4 py-2 text-sm shadow-xl shadow-black/30"
                >
                  {t.failed ? <CircleAlert className="size-4 shrink-0 text-danger-fg" aria-hidden /> : <CheckCircle2 className="size-4 shrink-0 text-brand-fg" aria-hidden />}
                  {t.text}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </ToastContext.Provider>
      </StoreProvider>
    </MotionConfig>
  );
}
