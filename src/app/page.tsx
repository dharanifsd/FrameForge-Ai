import { Header } from "@/components/dashboard/Header";
import { HeroSection } from "@/components/dashboard/HeroSection";
import { Workspace } from "@/components/dashboard/Workspace";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#09090D] text-zinc-100">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 sm:px-6 lg:px-8">
        <HeroSection />
        <Workspace />
      </main>
    </div>
  );
}
