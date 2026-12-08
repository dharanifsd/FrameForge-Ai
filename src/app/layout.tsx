import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ProjectProvider } from "@/components/providers/ProjectProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FRAMEFORGE AI — Production & Character Intelligence Platform",
  description:
    "From screenplay to production-ready visual blueprint. AI-powered screenplay analysis, character visual reference intelligence, and cinematic shot breakdown.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#09090D] text-zinc-100 selection:bg-[#8B5CF6]/30 selection:text-white">
        <ProjectProvider>{children}</ProjectProvider>
      </body>
    </html>
  );
}
