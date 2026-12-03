import { useState } from "react";
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Code2,
  Database,
  ExternalLink,
  Info,
} from "lucide-react";
import {
  ComparedFoodSummary,
  NhanesBenchmarkItem,
  NhanesContext,
} from "../types";

interface SourceLinksCardProps {
  foodA: ComparedFoodSummary;
  foodB: ComparedFoodSummary;
  nhanesContext?: NhanesContext | null;
  surveyCohorts?: NhanesBenchmarkItem[];
}

const NHANES_URL =
  "https://wwwn.cdc.gov/nchs/nhanes/continuousnhanes/overview.aspx?BeginYear=2017";

export function SourceLinksCard({
  foodA,
  foodB,
  nhanesContext,
  surveyCohorts = [],
}: SourceLinksCardProps) {
  const [activeTab, setActiveTab] = useState<"sources" | "survey">("sources");
  const [showRawJson, setShowRawJson] = useState(false);

  const items = [
    { slot: "Food A", accent: "amber", data: foodA },
    { slot: "Food B", accent: "emerald", data: foodB },
  ] as const;

  const nhanesSourceUrl = nhanesContext?.source_url || NHANES_URL;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#101114]/90 p-5 shadow-2xl backdrop-blur-md">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-[#ff6363]/30 bg-[#ff6363]/15 p-2 text-[#ff6363]">
            <Database className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-wide text-zinc-100 uppercase">
              Data Sources &amp; Traceability
            </h2>
            <p className="text-xs text-zinc-400">
              USDA FoodData Central, ICMR-NIN IFCT 2017, and CDC NHANES 2017–2018
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-white/10 bg-[#090a0c] p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab("sources")}
              className={`rounded-md px-3 py-1 transition ${
                activeTab === "sources"
                  ? "bg-[#ff6363] text-white shadow-[0_0_16px_rgba(255,99,99,0.4)] shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Source Records
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("survey")}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 transition ${
                activeTab === "survey"
                  ? "bg-[#ff6363] text-white shadow-[0_0_16px_rgba(255,99,99,0.4)] shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <BarChart3
                className={`h-3.5 w-3.5 ${
                  activeTab === "survey" ? "text-black" : "text-[#ff6363]"
                }`}
              />
              Observed Survey Statistics
            </button>
          </div>

          {activeTab === "sources" && (
            <button
              type="button"
              onClick={() => setShowRawJson((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#ff6363]/50 hover:text-[#ff8585]"
            >
              <Code2 className="h-3.5 w-3.5 text-[#ff6363]" />
              View Raw JSON
              {showRawJson ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {activeTab === "sources" ? (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            {items.map(({ slot, accent, data }) => (
              <div
                key={`${slot}-${data.food_id}`}
                className="rounded-xl border border-white/10 bg-[#090a0c]/70 p-4"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase ${
                      accent === "amber"
                        ? "border-[#ff6363]/40 bg-[#ff6363]/15 text-[#ff8585]"
                        : "border-[#57c1ff]/40 bg-[#57c1ff]/15 text-[#8ad4ff]"
                    }`}
                  >
                    {slot}
                  </span>
                  <span className="rounded-md border border-white/10 bg-[#101114] px-2 py-0.5 font-mono text-xs font-medium text-zinc-400">
                    ID: {data.food_id}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-zinc-100">
                  {data.name}{" "}
                  <span className="text-xs font-normal text-zinc-400">
                    ({data.state})
                  </span>
                </h3>

                <p className="mt-1 text-xs text-zinc-400">
                  Source:{" "}
                  <span className="font-semibold text-zinc-200">
                    {data.source_name}
                  </span>
                  {data.match_method ? ` • Match: ${data.match_method}` : ""}
                </p>

                {data.aliases.length > 0 && (
                  <p className="mt-1.5 text-xs text-zinc-500">
                    Aliases: {data.aliases.slice(0, 4).join(", ")}
                  </p>
                )}

                <a
                  href={data.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#ff6363] hover:text-[#ff8585] hover:underline"
                >
                  Open official source record
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}

            {/* CDC NHANES 2017-2018 Benchmark Citation Card */}
            <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full border border-orange-500/40 bg-orange-500/15 px-2.5 py-0.5 text-xs font-bold text-orange-300 uppercase">
                  Population Benchmark
                </span>
                <span className="rounded-md border border-orange-500/30 bg-[#101114] px-2 py-0.5 font-mono text-xs font-medium text-orange-300">
                  {nhanesContext?.data_origin === "nhanes_xpt"
                    ? "XPT Live"
                    : "Cached Fallback"}
                </span>
              </div>

              <h3 className="text-sm font-bold text-zinc-100">
                CDC NHANES 2017–2018
              </h3>

              <p className="mt-1 text-xs text-zinc-400">
                Cohort:{" "}
                <span className="font-semibold text-zinc-200">
                  {nhanesContext?.age_group || "all_adults"}
                </span>{" "}
                &bull; Activity:{" "}
                <span className="font-semibold text-zinc-200">
                  {nhanesContext?.activity_level || "all"}
                </span>
              </p>

              <p className="mt-1.5 text-xs text-zinc-500">
                Observed adult Day 1 recall medians (DR1TOT_J); non-prescriptive.
              </p>

              <a
                href={nhanesSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-orange-400 hover:text-orange-300 hover:underline"
              >
                Open CDC NHANES 2017–2018 overview
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {showRawJson && (
            <div className="mt-4 rounded-xl border border-white/10 bg-[#090a0c] p-4 text-xs text-zinc-200">
              <div className="mb-2 flex items-center justify-between text-zinc-500">
                <span className="font-mono">raw_per_100g_and_nhanes.json</span>
                <span>SQLite + ChromaDB + NHANES verified payload</span>
              </div>
              <pre className="max-h-72 overflow-auto font-mono leading-relaxed text-amber-200/90">
                {JSON.stringify(
                  {
                    food_a: foodA.per_100g_record,
                    food_b: foodB.per_100g_record,
                    nhanes_context: nhanesContext || null,
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-xl border border-[#ff6363]/30 bg-[#ff6363]/10 px-3.5 py-2.5 text-xs text-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#ff6363]" />
            <p>
              <strong>Read-Only Observed Survey Statistics (DIQ_J &amp; BPX_J):</strong>{" "}
              Descriptive public-health context from CDC NHANES 2017–2018 adult
              survey participants. Never used to diagnose users or prescribe
              clinical diets.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#090a0c] font-bold uppercase tracking-wider text-zinc-400">
                  <th className="px-3 py-2.5">Age Cohort</th>
                  <th className="px-3 py-2.5">Activity Filter</th>
                  <th className="px-3 py-2.5">Sample (n)</th>
                  <th className="px-3 py-2.5">Median BMI (BMX_J)</th>
                  <th className="px-3 py-2.5">Median BP (BPX_J)</th>
                  <th className="px-3 py-2.5">Reported Diabetes % (DIQ_J)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {(surveyCohorts.length > 0
                  ? surveyCohorts
                  : nhanesContext
                  ? [
                      {
                        age_group: nhanesContext.age_group,
                        activity_level: nhanesContext.activity_level,
                        bmi_range: nhanesContext.bmi_range,
                        sample_size: nhanesContext.sample_size ?? 0,
                        medians: nhanesContext.cohort_medians,
                        survey_statistics: nhanesContext.survey_statistics,
                        data_origin: nhanesContext.data_origin,
                        source_name: nhanesContext.source_name,
                        source_url: nhanesContext.source_url,
                      },
                    ]
                  : []
                ).map((cohort) => {
                  const stats = cohort.survey_statistics;
                  const isActive =
                    nhanesContext?.age_group === cohort.age_group;
                  return (
                    <tr
                      key={`${cohort.age_group}-${cohort.activity_level}`}
                      className={
                        isActive
                          ? "bg-[#ff6363]/10 font-semibold text-amber-200"
                          : "text-zinc-300 hover:bg-zinc-800/40"
                      }
                    >
                      <td className="px-3 py-2.5 font-mono text-zinc-100">
                        {cohort.age_group}
                      </td>
                      <td className="px-3 py-2.5 text-zinc-400">
                        {cohort.activity_level}
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        {stats.sample_size}
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        {stats.median_bmi ?? "N/A"}
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        {stats.median_systolic_bp_mmhg ?? "N/A"} /{" "}
                        {stats.median_diastolic_bp_mmhg ?? "N/A"} mm Hg
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        {stats.pct_self_reported_diabetes !== null &&
                        stats.pct_self_reported_diabetes !== undefined
                          ? `${stats.pct_self_reported_diabetes}%`
                          : "N/A"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}