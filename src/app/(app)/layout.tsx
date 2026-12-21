import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";

// The signed-in area renders only in the browser (data lives in localStorage in this demo),
// so opt it out of Next's instant-navigation prerender check.
export const instant = false;

// The shell reads the current path/params (client hooks), so it streams in
// behind a Suspense boundary instead of blocking the static prerender.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
