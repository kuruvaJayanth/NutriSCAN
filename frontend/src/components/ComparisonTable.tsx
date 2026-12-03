import { Focus, Tag } from "lucide-react";
import {
  ComparedFoodSummary,
  NhanesContext,
  NutrientComparisonRow,
  RulesAnalysis,
} from "../types";

interface ComparisonTableProps {
  foodA: ComparedFoodSummary;
  foodB: ComparedFoodSummary;
  rows: NutrientComparisonRow[];
  nhanesContext?: NhanesContext | null;
  rulesAnalysis?: RulesAnalysis | null;
}

function renderNhanesBadge(pct: number | null) {
  if (pct === null || pct === undefined) {
    return (
      <span className="mt-1 inline-block rounded border border-white/10 bg-[#101114] px-1.5 py-0.5 font-sans text-[10px] font-medium text-zinc-500">
        N/A vs NHANES
      </span>
    );
  }
  return (
    <span className="mt-1 inline-block rounded border border-[#ff6363]/25 bg-[#ff6363]/10 px-1.5 py-0.5 font-sans text-[10px] font-medium text-[#ff8585]">
      {pct}% of NHANES median
    </span>
  );
}

export function ComparisonTable({
  foodA,
  foodB,
  rows,
  nhanesContext,
  rulesAnalysis,
}: ComparisonTableProps) {
  const tagsA = rulesAnalysis?.food_tags?.food_a || [];
  const tagsB = rulesAnalysis?.food_tags?.food_b || [];

  return (
    <div className="rounded-2xl border border-white/10 bg-[#101114]/90 p-5 shadow-2xl backdrop-blur-md">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold tracking-wide text-zinc-100 uppercase">
            Nutrient Comparison Breakdown
          </h2>
          <p className="text-xs text-zinc-400">
            Priority nutrients highlighted at top &bull; Cohort:{" "}
            {nhanesContext
              ? `${nhanesContext.age_group} (${nhanesContext.activity_level}, BMI ${nhanesContext.bmi_range})`
              : "NHANES 2017–2018"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ff6363]/30 bg-[#ff6363]/10 px-3 py-1 font-semibold text-[#ff8585]">
            <span className="h-2 w-2 rounded-full bg-[#ff6363]" />
            A: {foodA.name} ({foodA.portion_g}g, {foodA.state})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#57c1ff]/30 bg-[#57c1ff]/10 px-3 py-1 font-semibold text-[#8ad4ff]">
            <span className="h-2 w-2 rounded-full bg-[#57c1ff]" />
            B: {foodB.name} ({foodB.portion_g}g, {foodB.state})
          </span>
        </div>
      </div>

      {/* Deterministic Nutrient Profile Tags */}
      {(tagsA.length > 0 || tagsB.length > 0) && (
        <div className="mb-4 grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-[#ff6363]/20 bg-[#090a0c]/70 p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#ff6363] uppercase">
              <Tag className="h-3 w-3 text-[#ff6363]" />
              {foodA.name} — Key Highlights
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tagsA.map((tag) => (
                <span
                  key={`${tag.label}-${tag.metric_text}`}
                  title={tag.metric_text}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    tag.is_priority
                      ? "border-[#ff6363]/50 bg-[#ff6363]/20 text-amber-200"
                      : "border-white/15 bg-[#101114] text-zinc-300"
                  }`}
                >
                  {tag.label}
                  <span className="font-mono text-[10px] opacity-75">
                    ({tag.metric_text})
                  </span>
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#57c1ff]/20 bg-[#090a0c]/70 p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#57c1ff] uppercase">
              <Tag className="h-3 w-3 text-[#57c1ff]" />
              {foodB.name} — Key Highlights
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tagsB.map((tag) => (
                <span
                  key={`${tag.label}-${tag.metric_text}`}
                  title={tag.metric_text}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    tag.is_priority
                      ? "border-[#ff6363]/50 bg-[#ff6363]/20 text-amber-200"
                      : "border-white/15 bg-[#101114] text-zinc-300"
                  }`}
                >
                  {tag.label}
                  <span className="font-mono text-[10px] opacity-75">
                    ({tag.metric_text})
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-white/10 bg-[#090a0c]/90 text-xs font-bold uppercase tracking-wider text-zinc-400">
              <th className="rounded-tl-lg px-3 py-3">Nutrient</th>
              <th className="px-3 py-3 text-[#ff6363]">
                Food A ({foodA.portion_g}g)
              </th>
              <th className="px-3 py-3 text-[#57c1ff]">
                Food B ({foodB.portion_g}g)
              </th>
              <th className="px-3 py-3">Diff (A &minus; B)</th>
              <th className="px-3 py-3">% vs B</th>
              <th className="rounded-tr-lg px-3 py-3 text-orange-400">
                NHANES Benchmark
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/80">
            {rows.map((row) => {
              const diffPositive =
                row.diff_a_minus_b !== null && row.diff_a_minus_b > 0;
              const diffNegative =
                row.diff_a_minus_b !== null && row.diff_a_minus_b < 0;
              const highlighted = row.is_focused || row.is_priority;

              return (
                <tr
                  key={row.key}
                  className={`transition ${
                    highlighted
                      ? "bg-[#ff6363]/5 hover:bg-[#ff6363]/10"
                      : "hover:bg-zinc-800/40"
                  }`}
                >
                  <td
                    className={`px-3 py-3 font-medium text-zinc-200 ${
                      highlighted ? "border-l-4 border-[#ff6363] pl-2" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{row.label}</span>
                      {highlighted && (
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-[#ff6363]/40 bg-[#ff6363]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#ff8585] uppercase">
                          <Focus className="h-2.5 w-2.5" />
                          Priority
                        </span>
                      )}
                    </div>
                  </td>

                  <td
                    className={`px-3 py-3 font-mono text-sm ${
                      row.higher_in === "A"
                        ? "font-bold text-[#ff6363]"
                        : "text-zinc-300"
                    }`}
                  >
                    <div>{row.food_a_display}</div>
                    {renderNhanesBadge(row.food_a_pct_nhanes_median)}
                  </td>

                  <td
                    className={`px-3 py-3 font-mono text-sm ${
                      row.higher_in === "B"
                        ? "font-bold text-[#57c1ff]"
                        : "text-zinc-300"
                    }`}
                  >
                    <div>{row.food_b_display}</div>
                    {renderNhanesBadge(row.food_b_pct_nhanes_median)}
                  </td>

                  <td className="px-3 py-3 font-mono text-sm">
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${
                        diffPositive
                          ? "border-[#ff6363]/30 bg-[#ff6363]/10 text-[#ff8585]"
                          : diffNegative
                          ? "border-[#57c1ff]/30 bg-[#57c1ff]/10 text-[#8ad4ff]"
                          : "border-white/15 bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {row.diff_display}
                    </span>
                  </td>

                  <td className="px-3 py-3 font-mono text-xs text-zinc-400">
                    {row.pct_diff_display}
                  </td>

                  <td className="px-3 py-3 text-xs text-zinc-300">
                    <div className="font-mono font-semibold text-orange-300">
                      {row.nhanes_median_display}
                      <span className="ml-1 font-sans text-[10px] font-normal text-zinc-500">
                        /day median
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      A:{" "}
                      <span className="font-semibold text-[#ff6363]">
                        {row.food_a_pct_nhanes_median !== null
                          ? `${row.food_a_pct_nhanes_median}%`
                          : "N/A"}
                      </span>{" "}
                      &bull; B:{" "}
                      <span className="font-semibold text-[#57c1ff]">
                        {row.food_b_pct_nhanes_median !== null
                          ? `${row.food_b_pct_nhanes_median}%`
                          : "N/A"}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}