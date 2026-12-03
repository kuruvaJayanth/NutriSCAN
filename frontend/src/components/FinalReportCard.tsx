import { useState } from "react";
import { Check, Copy, Download, FileText, Printer } from "lucide-react";
import { FinalReport } from "../types";

interface FinalReportCardProps {
  report: FinalReport;
}

export function FinalReportCard({ report }: FinalReportCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(report.markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownload = () => {
    const blob = new Blob([report.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nutriscan-comparison-report.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#101114]/90 p-5 shadow-2xl backdrop-blur-md">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-[#ff6363]/30 bg-[#ff6363]/15 p-2 text-[#ff6363]">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-wide text-zinc-100 uppercase">
              Final Generated Report
            </h2>
            <p className="text-xs text-zinc-400">
              {report.title} &bull; Generated {report.generated_at}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#ff6363]/50 hover:text-[#ff8585]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#57c1ff]" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Report
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff6363]/40 bg-[#ff6363]/15 px-3 py-1.5 text-xs font-bold text-[#ff8585] transition hover:bg-[#ff6363] hover:text-black"
          >
            <Download className="h-3.5 w-3.5" />
            Download Report (.md)
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#090a0c] px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-[#ff6363]/50 hover:text-[#ff8585]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-[#090a0c]/90 p-4 font-mono text-xs leading-relaxed text-zinc-300">
        {report.markdown}
      </pre>
    </div>
  );
}