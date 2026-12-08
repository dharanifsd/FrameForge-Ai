import {
  AlertTriangle,
  CheckCircle2,
  GitCompare,
  Info,
  PlusCircle,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import type {
  CharacterReconciliationReport,
  ReconciliationCategory,
} from "@/types/film";

const CATEGORY_STYLE: Record<
  ReconciliationCategory,
  { label: string; classes: string; icon: typeof CheckCircle2 }
> = {
  match: {
    label: "Match",
    classes: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
    icon: CheckCircle2,
  },
  consistent: {
    label: "Consistent",
    classes: "border-sky-500/35 bg-sky-500/15 text-sky-300",
    icon: CheckCircle2,
  },
  additional_detail: {
    label: "Additional Visual Detail",
    classes: "border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-violet-200",
    icon: PlusCircle,
  },
  missing_in_script: {
    label: "Not Specified in Script",
    classes: "border-zinc-600/50 bg-zinc-800/70 text-zinc-300",
    icon: Info,
  },
  missing_in_reference: {
    label: "Not Visible in Reference",
    classes: "border-amber-500/35 bg-amber-500/15 text-amber-300",
    icon: Info,
  },
  difference: {
    label: "Difference",
    classes: "border-rose-500/35 bg-rose-500/15 text-rose-300",
    icon: AlertTriangle,
  },
};

export function ReconciliationPanel({
  reconciliation,
}: {
  reconciliation?: CharacterReconciliationReport;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#16161F] text-[#A78BFA]">
          <GitCompare className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-white">
            Character Identity Reconciliation
          </h2>
          <p className="text-xs text-zinc-400">
            Compares screenplay-derived traits with visual reference
            observations
          </p>
        </div>
      </div>

      {!reconciliation ? (
        <div className="mt-4 rounded-xl border border-dashed border-white/10 bg-[#09090D]/60 p-5 text-xs text-zinc-400">
          Upload a reference image and run{" "}
          <span className="font-medium text-zinc-200">
            Analyze Image with AI
          </span>{" "}
          to generate a source-by-source reconciliation report.
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="rounded-xl border border-white/[0.06] bg-[#16161F]/70 p-3.5 text-xs leading-relaxed text-zinc-200">
            {reconciliation.summary}
          </p>

          <div className="space-y-2.5">
            {reconciliation.items.map((item, idx) => {
              const meta = CATEGORY_STYLE[item.category];
              const Icon = meta.icon;

              return (
                <div
                  key={`${item.attribute}-${idx}`}
                  className="rounded-xl border border-white/[0.07] bg-[#09090D]/80 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      {item.attribute}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.classes}`}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      <span>{meta.label}</span>
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-lg border border-white/[0.05] bg-[#111117] p-2.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Screenplay
                      </span>
                      <p className="mt-1 text-zinc-300">
                        {item.screenplayValue}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/[0.05] bg-[#111117] p-2.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Reference Image
                      </span>
                      <p className="mt-1 text-zinc-300">
                        {item.referenceValue}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
                    {item.note}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
