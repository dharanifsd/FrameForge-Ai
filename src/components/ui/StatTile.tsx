import type { LucideIcon } from "lucide-react";

interface StatTileProps {
  label: string;
  value: number;
  icon: LucideIcon;
}

export function StatTile({ label, value, icon: Icon }: StatTileProps) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#16161F]/80 px-4 py-3.5 transition-colors hover:border-white/15">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
          {label}
        </span>
        <Icon className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
      </div>
      <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-white">
        {value}
      </p>
    </div>
  );
}
