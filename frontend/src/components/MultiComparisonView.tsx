import { Award, ExternalLink, Sparkles, Trophy } from "lucide-react";

export interface MultiFoodItemResult {
  slot_label: string;
  food_id: string;
  name: string;
  state: string;
  portion_g: number;
  source_name: string;
  source_url: string;
  quality_score: number;
  nutrients: Record<string, number>;
}

export interface MultiMatrixRow {
  key: string;
  label: string;
  unit: string;
  values: number[];
  max_value: number;
  min_value: number;
  nhanes_median: number | null;
}

export interface MultiCompareResponse {
  status: "ok" | "blocked";
  items?: MultiFoodItemResult[];
  ranked_items?: MultiFoodItemResult[];
  winner?: MultiFoodItemResult;
  matrix_rows?: MultiMatrixRow[];
  profile_summary?: {
    age: number;
    age_group: string;
    bmi: number;
    bmi_category: string;
    activity_label: string;
    goal_label: string;
  };
  disclaimer?: string;
}

interface MultiComparisonViewProps {
  data: MultiCompareResponse;
}

const LOWER_IS_BETTER = new Set(["sodium_mg", "sugar_g"]);

export function MultiComparisonView({ data }: MultiComparisonViewProps) {
  const items = data.items || [];
  const ranked = data.ranked_items || [];
  const winner = data.winner;
  const rows = data.matrix_rows || [];

  if (!items.length || !winner) return null;

  return (
    <div className="space-y-6">
      {/* Top Winner & Ranking Banner */}
      <div className="rounded-2xl border border-[#ff6363]/40 bg-[#101114]/90 p-5 shadow-2xl backdrop-blur-md">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg border border-[#ff6363]/30 bg-[#ff6363]/15 p-2 text-[#ff6363]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-wide text-zinc-100 uppercase">
                Multi-Food Ranking ({items.length} Items Compared)
              </h2>
              <p className="text-xs text-zinc-400">
                Ranked by nutrient density score aligned to your active goal
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ff6363]/40 bg-[#ff6363]/15 px-3 py-1 text-xs font-bold tracking-wide text-[#ff8585] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Top Pick: {winner.name} ({winner.quality_score}/100)
          </span>
        </div>

        {/* Ranked Cards Grid */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ranked.map((item, rankIdx) => {
            const isFirst = rankIdx === 0;
            return (
              <div
                key={`${item.slot_label}-${item.food_id}-${rankIdx}`}
                className={`rounded-xl border p-4 transition ${
                  isFirst
                    ? "border-[#ff6363]/60 bg-gradient-to-br from-[#ff6363]/15 via-zinc-950 to-zinc-950 shadow-lg shadow-[#ff6363]/10"
                    : "border-white/10 bg-[#090a0c]/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                      isFirst
                        ? "bg-[#ff6363] text-white shadow-[0_0_16px_rgba(255,99,99,0.4)]"
                        : "border border-white/15 bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    #{rankIdx + 1} &bull; {item.slot_label}
                  </span>
                  <span className="font-mono text-lg font-black text-zinc-100">
                    {item.quality_score}
                    <span className="text-xs font-normal text-zinc-500">/100</span>
                  </span>
                </div>

                <h3 className="mt-2 truncate text-sm font-bold text-zinc-100">
                  {item.name}
                </h3>
                <p className="text-xs text-zinc-400">
                  Portion: <span className="font-mono text-zinc-200">{item.portion_g}g</span>{" "}
                  ({item.state})
                </p>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full ${
                      isFirst
                        ? "bg-gradient-to-r from-[#ff6363] to-orange-500"
                        : "bg-[#57c1ff]"
                    }`}
                    style={{ width: `${item.quality_score}%` }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-400">
                  <span>{item.source_name}</span>
                  {item.source_url && (
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#ff6363] hover:underline"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Multi-Food Nutrient Matrix Table */}
      <div className="rounded-2xl border border-white/10 bg-[#101114]/90 p-5 shadow-2xl backdrop-blur-md">
        <div className="mb-4 flex items-center gap-2">
          <Award className="h-4 w-4 text-[#ff6363]" />
          <div>
            <h3 className="text-base font-bold tracking-wide text-zinc-100 uppercase">
              Side-by-Side Multi-Food Nutrient Matrix
            </h3>
            <p className="text-xs text-zinc-400">
              Best value per nutrient highlighted in gold &bull; Scaled to exact portion weights
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-[#090a0c]/90 text-xs font-bold uppercase tracking-wider text-zinc-400">
                <th className="rounded-tl-lg px-3 py-3">Nutrient</th>
                {items.map((item, idx) => (
                  <th
                    key={`${item.slot_label}-${idx}`}
                    className="px-3 py-3 text-[#ff8585]"
                  >
                    <div>{item.name}</div>
                    <div className="font-mono text-[10px] font-normal text-zinc-400">
                      {item.portion_g}g ({item.slot_label})
                    </div>
                  </th>
                ))}
                <th className="rounded-tr-lg px-3 py-3 text-orange-400">
                  NHANES Daily Median
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {rows.map((row) => {
                const lowerBetter = LOWER_IS_BETTER.has(row.key);
                const bestVal = lowerBetter ? row.min_value : row.max_value;

                return (
                  <tr key={row.key} className="hover:bg-zinc-800/40">
                    <td className="px-3 py-2.5 font-medium text-zinc-200">
                      {row.label}{" "}
                      <span className="text-xs text-zinc-500">({row.unit})</span>
                    </td>
                    {row.values.map((val, idx) => {
                      const isBest = val === bestVal && row.max_value !== row.min_value;
                      return (
                        <td
                          key={idx}
                          className={`px-3 py-2.5 font-mono text-sm ${
                            isBest
                              ? "font-bold text-[#ff6363]"
                              : "text-zinc-300"
                          }`}
                        >
                          {val} {row.unit}
                          {isBest && (
                            <span className="ml-1.5 rounded border border-[#ff6363]/30 bg-[#ff6363]/10 px-1.5 py-0.5 font-sans text-[10px] font-bold text-[#ff8585] uppercase">
                              {lowerBetter ? "Lowest" : "Highest"}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 font-mono text-xs text-orange-300">
                      {row.nhanes_median !== null && row.nhanes_median !== undefined
                        ? `${row.nhanes_median} ${row.unit}`
                        : "N/A"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}