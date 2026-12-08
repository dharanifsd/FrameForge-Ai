import { Film, ScanText, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

const FEATURES = [
  {
    title: "AI Screenplay Analysis",
    description:
      "Extracts title, logline, locations, and chronological scene structure while preserving your original script.",
    icon: ScanText,
  },
  {
    title: "Character Intelligence",
    description:
      "Identifies every character with explicitly supported traits, hair, wardrobe, and mentioned accessories.",
    icon: Users,
  },
  {
    title: "Cinematic Shot Breakdown",
    description:
      "Translates each scene into technical shot lists with camera angles, movement, and start/end frame compositions.",
    icon: Film,
  },
] as const;

export function HeroSection() {
  return (
    <section className="border-b border-white/[0.06] pb-8 pt-8 sm:pb-10 sm:pt-10">
      <div className="max-w-3xl">
        <Badge variant="violet">Screenplay Intelligence Engine</Badge>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Turn your screenplay into a visual blueprint.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-zinc-400">
          FrameForge AI gives independent filmmakers and AI directors a
          structured pre-production breakdown—extracting grounded character
          profiles, locations, and technical shot-by-shot compositions directly
          from your script.
        </p>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <div
              key={feature.title}
              className="group rounded-xl border border-white/[0.08] bg-[#111117] p-4 transition-colors hover:border-[#8B5CF6]/40"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#16161F] text-[#A78BFA] transition-colors group-hover:border-[#8B5CF6]/40 group-hover:bg-[#8B5CF6]/10">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-white">
                  {feature.title}
                </h2>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-zinc-400">
                {feature.description}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
