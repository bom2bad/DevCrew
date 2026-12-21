import Link from "next/link";
import { cn } from "@/lib/utils";

/** Small cat-head mark used in the logo. */
export function CatMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none">
      <path d="M6 13 7 4l6 5h6l6-5 1 9v6c0 5.5-4.5 9-10 9S6 24.5 6 19v-6Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="12" cy="17" r="1.7" fill="currentColor" />
      <circle cx="20" cy="17" r="1.7" fill="currentColor" />
      <path d="M14.5 21.5h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5 text-xl font-bold tracking-tight", className)}>
      <CatMark className="size-7 text-text" />
      <span>Campus<span className="text-brand-fg">Crew</span></span>
    </Link>
  );
}

/** Hero mascot: a cat wearing headphones, drawn in the brand colours. */
export function Mascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 170" className={className} aria-hidden>
      <defs>
        <linearGradient id="m-body" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#2a2240" />
          <stop offset="1" stopColor="#1a1530" />
        </linearGradient>
        <radialGradient id="m-face" cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ddd6fe" />
        </radialGradient>
      </defs>
      {/* sparkles */}
      <path d="M28 52l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#3ddc84" opacity=".9" />
      <path d="M172 66l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#3ddc84" opacity=".8" />
      <circle cx="160" cy="18" r="10" fill="none" stroke="#8b5cf6" strokeWidth="2" opacity=".7" />
      {/* laptop */}
      <rect x="58" y="128" width="88" height="40" rx="6" fill="url(#m-body)" stroke="#3d3360" />
      <path d="M96 142l6-4 6 4v8h-12z" fill="#3ddc84" />
      {/* head */}
      <path d="M62 78 66 40l22 18h28l22-18 4 38v18c0 22-18 34-40 34s-40-12-40-34z" fill="url(#m-body)" />
      <path d="M70 52l4 14 10-6zM134 52l-4 14-10-6z" fill="#8b5cf6" opacity=".6" />
      <ellipse cx="102" cy="96" rx="30" ry="26" fill="url(#m-face)" />
      <ellipse cx="91" cy="92" rx="4" ry="5.5" fill="#1a1530" />
      <ellipse cx="113" cy="92" rx="4" ry="5.5" fill="#1a1530" />
      <circle cx="92.5" cy="90" r="1.4" fill="#fff" />
      <circle cx="114.5" cy="90" r="1.4" fill="#fff" />
      <path d="M99 101h6l-3 3z" fill="#f472b6" />
      <ellipse cx="84" cy="101" rx="4" ry="2.5" fill="#f9a8d4" opacity=".7" />
      <ellipse cx="120" cy="101" rx="4" ry="2.5" fill="#f9a8d4" opacity=".7" />
      {/* paws */}
      <ellipse cx="86" cy="128" rx="10" ry="6" fill="#fff" />
      <ellipse cx="118" cy="128" rx="10" ry="6" fill="#fff" />
      {/* headphones */}
      <path d="M56 86c0-34 20-56 46-56s46 22 46 56" fill="none" stroke="#8b5cf6" strokeWidth="8" strokeLinecap="round" />
      <rect x="46" y="76" width="20" height="32" rx="9" fill="#a78bfa" />
      <rect x="138" y="76" width="20" height="32" rx="9" fill="#a78bfa" />
      <rect x="52" y="84" width="8" height="16" rx="4" fill="#3ddc84" />
      <rect x="144" y="84" width="8" height="16" rx="4" fill="#3ddc84" />
    </svg>
  );
}
