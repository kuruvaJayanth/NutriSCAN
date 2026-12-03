import { Bot, CheckCircle2 } from "lucide-react";

interface ExplanationCardProps {
  text: string;
  profileContextSummary?: string;
  bulletPoints?: string[];
  provider: string;
}

export function ExplanationCard({
  text,
  profileContextSummary,
  bulletPoints,
  provider,
}: ExplanationCardProps) {
  const providerLabel = provider.startsWith("gemini:")
    ? `Gemini (${provider.replace("gemini:", "")})`
    : "Verified Nutrient Insights";

  return (
    <div className="rounded-2xl border border-white/10 bg-[#101114]/90 p-5 shadow-2xl backdrop-blur-md">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-[#ff6363]/30 bg-[#ff6363]/15 p-2 text-[#ff6363]">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-wide text-zinc-100 uppercase">
              Tailored Food Insights
            </h2>
            <p className="text-xs text-zinc-400">
              Grounded in verified nutrient data &amp; NHANES observed survey medians
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#ff6363]/30 bg-[#ff6363]/10 px-2.5 py-1 text-xs font-semibold text-[#ff8585]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {providerLabel}
        </span>
      </div>

      {profileContextSummary || (bulletPoints && bulletPoints.length > 0) ? (
        <div className="space-y-3 rounded-xl border border-white/10 bg-[#090a0c]/70 p-4">
          {profileContextSummary && (
            <p className="rounded-lg border border-[#ff6363]/25 bg-[#ff6363]/10 px-3 py-2 text-xs font-medium leading-relaxed text-amber-200">
              {profileContextSummary}
            </p>
          )}
          {bulletPoints && bulletPoints.length > 0 && (
            <ul className="space-y-2 text-sm leading-relaxed text-zinc-200">
              {bulletPoints.map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff6363]" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="rounded-xl border border-white/10 bg-[#090a0c]/70 p-4 text-sm leading-relaxed text-zinc-200">
          {text}
        </p>
      )}
    </div>
  );
}