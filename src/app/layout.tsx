import type { Metadata } from "next";
import { Bai_Jamjuree, IBM_Plex_Sans_Thai } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

// Display face: Bai Jamjuree — geometric, techy, and designed for Thai + Latin.
const bai = Bai_Jamjuree({
  variable: "--font-bai",
  subsets: ["latin", "thai"],
  weight: ["500", "600", "700"],
});

// Body face: IBM Plex Sans Thai — very readable at small sizes in both scripts.
const plex = IBM_Plex_Sans_Thai({
  variable: "--font-plex",
  subsets: ["latin", "thai"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "CampusCrew — จัดการงานทีมสำหรับนักศึกษา",
  description:
    "แพลตฟอร์มจัดการโปรเจกต์และกิจกรรมสำหรับนักศึกษา ชมรม และทีมงานมหาวิทยาลัย",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${bai.variable} ${plex.variable} h-full`}>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
