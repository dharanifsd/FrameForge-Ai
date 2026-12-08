import { Suspense } from "react";
import { Header } from "@/components/dashboard/Header";
import { CharacterDetailView } from "@/components/characters/CharacterDetailView";

export default function CharacterDetailPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#09090D] text-zinc-100">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <div className="py-8">
              <div className="h-64 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117]" />
            </div>
          }
        >
          <CharacterDetailView />
        </Suspense>
      </main>
    </div>
  );
}
