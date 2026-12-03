import { AlertTriangle, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { FocusLens, GuardrailPayload } from "../types";

interface GuardrailBannerProps {
  guardrail?: GuardrailPayload | null;
  onTrySuggestion?: (suggestion: string, lens?: FocusLens | null) => void;
}

const DEFAULT_DISCLAIMER =
  "Comparison data is based on USDA FDC, ICMR-NIN IFCT 2017, and CDC NHANES 2017–2018 observational survey medians. Not personalized clinical or medical dietary advice.";

export function GuardrailBanner({
  guardrail,
  onTrySuggestion,
}: GuardrailBannerProps) {
  const disclaimerText = guardrail?.disclaimer || DEFAULT_DISCLAIMER;
  const lensLabel = guardrail?.suggested_lens_label || "Objective";

  return (
    <div className="space-y-3">
      {guardrail?.blocked && (
        <div
          role="alert"
          className="rounded-2xl border border-[#ff6363]/40 bg-amber-950/35 p-5 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-start gap-3.5">
            <div className="rounded-xl border border-[#ff6363]/30 bg-[#ff6363]/15 p-2.5 text-[#ff6363]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold tracking-wide text-[#ff8585] uppercase">
                  Safety Guardrail Notice
                </h3>
                {guardrail.reason_category && (
                  <span className="rounded-full border border-[#ff6363]/30 bg-[#ff6363]/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                    {guardrail.reason_category.replace(/_/g, " ")}
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-zinc-200">
                {guardrail.message}
              </p>
              {guardrail.matched_signals.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#ff8585]/90">
                  <span className="font-semibold">Detected clinical terms:</span>
                  {guardrail.matched_signals.map((signal) => (
                    <span
                      key={signal}
                      className="rounded-md border border-[#ff6363]/30 bg-[#090a0c]/80 px-2 py-0.5 font-mono text-amber-200"
                    >
                      {signal}
                    </span>
                  ))}
                </div>
              )}
              {guardrail.suggested_comparison && onTrySuggestion && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onTrySuggestion(
                        guardrail.suggested_comparison!,
                        guardrail.suggested_lens
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff6363] to-orange-600 px-4 py-2 text-xs font-extrabold tracking-wide text-black uppercase shadow-lg shadow-[#ff6363]/20 transition hover:from-[#ff6363] hover:to-orange-500"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Switch to Objective {lensLabel} Comparison
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#101114]/70 px-4 py-3 text-xs text-zinc-400">
        {guardrail?.blocked ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff6363]" />
        ) : (
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#57c1ff]" />
        )}
        <p className="leading-relaxed">{disclaimerText}</p>
      </div>
    </div>
  );
}