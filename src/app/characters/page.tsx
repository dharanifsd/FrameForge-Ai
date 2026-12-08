import { Header } from "@/components/dashboard/Header";
import { CharactersDashboard } from "@/components/characters/CharactersDashboard";

export default function CharactersPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#09090D] text-zinc-100">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 sm:px-6 lg:px-8">
        <CharactersDashboard />
      </main>
    </div>
  );
}
