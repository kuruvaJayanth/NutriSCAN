import { Award, CheckCircle2, Lightbulb, Sparkles } from "lucide-react";
import { ComparedFoodSummary, ModelAssessment } from "../types";

interface ModelVerdictCardProps {
  foodA: ComparedFoodSummary;
  foodB: ComparedFoodSummary;
  assessment: ModelAssessment;
  suggestions: string[];
}

export function ModelVerdictCard({
  foodA,
  foodB,
  assessment,
  suggestions,
}: ModelVerdictCardProps) {
  const isWinnerA = assessment.recommended_choice === "food_a";
  const isWinnerB = assessment.recommended_choice === "food_b";

  return (
    <div className="rounded-2xl border border-[#ff6363]/30 bg-[#101114]/90 p-5 shadow-2xl backdrop-blur-md">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-[#ff6363]/30 bg-[#ff6363]/15 p-2 text-[#ff6363]">
            <Award className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-wide text-zinc-100 uppercase">
              Quality Verdict &amp; Score
            </h2>
            <p className="text-xs text-zinc-400">
              Objective per-100 g nutrient density score aligned to your active profile
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#ff6363]/40 bg-[#ff6363]/15 px-3 py-1 text-xs font-bold tracking-wide text-[#ff8585] uppercase">
          <Sparkles className="h-3.5 w-3.5" />
          {assessment.verdict_badge}
        </span>
      </div>

      {/* Verdict Summary Banner */}
      <div className="mb-4 rounded-xl border border-[#ff6363]/25 bg-gradient-to-r from-[#ff6363]/10 via-orange-500/5 to-zinc-950/80 p-4">
        <h3 className="text-sm font-bold text-[#ff8585]">
          {assessment.verdict_title}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
          {assessment.verdict_summary}
        </p>
      </div>

      {/* Score Cards */}
      <div className="mb-4 grid gap-3 md:grid-cols-2">
        {[
          {
            slot: "Food A",
            food: foodA,
            score: assessment.food_a_score,
            tier: assessment.food_a_tier,
            strengths: assessment.food_a_strengths,
            winner: isWinnerA,
            barColor: "bg-gradient-to-r from-[#ff6363] to-orange-500",
          },
          {
            slot: "Food B",
            food: foodB,
            score: assessment.food_b_score,
            tier: assessment.food_b_tier,
            strengths: assessment.food_b_strengths,
            winner: isWinnerB,
            barColor: "bg-gradient-to-r from-[#57c1ff] to-teal-500",
          },
        ].map((item) => (
          <div
            key={item.slot}
            className={`rounded-xl border p-4 transition ${
              item.winner
                ? "border-[#ff6363]/50 bg-[#090a0c]/90 shadow-lg shadow-[#ff6363]/10"
                : "border-white/10 bg-[#090a0c]/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  {item.slot}
                </span>
                <p className="truncate text-sm font-bold text-zinc-100">
                  {item.food.name}
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono text-xl font-black text-zinc-100">
                  {item.score}
                  <span className="text-xs font-normal text-zinc-500">/100</span>
                </span>
                <p className="text-[11px] font-semibold text-[#ff6363]">
                  {item.tier}
                </p>
              </div>
            </div>

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className={`h-full rounded-full transition-all ${item.barColor}`}
                style={{ width: `${item.score}%` }}
              />
            </div>

            {item.strengths.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.strengths.map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1 rounded-full border border-white/15/80 bg-[#101114] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300"
                  >
                    <CheckCircle2 className="h-3 w-3 text-[#57c1ff]" />
                    {s}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Actionable Everyday Suggestions */}
      {suggestions.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-[#090a0c]/70 p-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#ff6363]">
            <Lightbulb className="h-4 w-4 text-[#ff6363]" />
            Practical Suggestions for Your Selection
          </div>
          <ul className="space-y-1.5 text-sm text-zinc-300">
            {suggestions.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff6363]" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}