import { CheckCircle2, Clock, Sparkles } from "lucide-react";
import type { CharacterStatus } from "@/types/film";

const STATUS_META: Record<
  CharacterStatus,
  {
    label: string;
    classes: string;
    icon: typeof Clock;
  }
> = {
  pending: {
    label: "Pending",
    classes: "border-zinc-700/70 bg-zinc-800/60 text-zinc-300",
    icon: Clock,
  },
  analyzed: {
    label: "Analyzed",
    classes: "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-violet-200",
    icon: Sparkles,
  },
  confirmed: {
    label: "Confirmed",
    classes: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
    icon: CheckCircle2,
  },
};

export function StatusBadge({ status }: { status: CharacterStatus }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.classes}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
