import type { Metadata } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

// Inter for Latin text, Noto Sans Thai (loopless, modern) for Thai — matches the mockup.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const notoThai = Noto_Sans_Thai({ variable: "--font-noto-thai", subsets: ["thai"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "CampusCrew — จัดการงานทีมสำหรับนักศึกษา",
  description: "แพลตฟอร์มจัดการโปรเจกต์และกิจกรรมสำหรับนักศึกษา ชมรม และทีมงานมหาวิทยาลัย",
};

// Applies the saved theme before first paint so there is no dark→light flash.
const themeScript = `try{var t=localStorage.getItem("campuscrew:theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" data-theme="dark" className={`${inter.variable} ${notoThai.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
