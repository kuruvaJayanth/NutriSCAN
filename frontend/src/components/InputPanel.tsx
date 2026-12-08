import { apiUrl } from '../api';
import { ChangeEvent, DragEvent, useState } from "react";
import {
  ArrowRightLeft,
  Camera,
  Check,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import {
  IdentifyImageResponse,
  UserProfile,
  VisionPrediction,
} from "../types";
import { ContextFilter } from "./ContextFilter";

export interface MultiFoodSlotPayload {
  name: string;
  grams: number;
}

interface InputPanelProps {
  loading: boolean;
  userProfile: UserProfile;
  onUserProfileChange: (next: UserProfile) => void;
  onCompareText: (query: string) => Promise<void>;
  onCompareMixed: (payload: {
    food_a: string;
    grams_a: number;
    food_b: string;
    grams_b: number;
  }) => Promise<void>;
  onCompareMulti?: (foods: MultiFoodSlotPayload[]) => Promise<void>;
}

interface SlotState {
  id: string;
  mode: "image" | "text";
  textName: string;
  grams: string;
  previewUrl: string | null;
  fileName: string | null;
  identifying: boolean;
  identifyError: string | null;
  provider: string | null;
  predictions: VisionPrediction[];
  scanToken?: number;
}

const DEMO_CHIPS: { label: string; query: string; isGuardrail?: boolean }[] = [
  {
    label: "150g cooked quinoa vs 100g rolled oats",
    query: "Compare 150g cooked quinoa vs 100g rolled oats",
  },
  {
    label: "ragi vs moong dal",
    query: "ragi vs moong dal",
  },
  {
    label: "100g paneer vs 100g boiled egg",
    query: "100g paneer vs 100g boiled egg",
  },
  {
    label: "Guardrail demo: diabetes breakfast",
    query: "I have diabetes, what should I eat for breakfast?",
    isGuardrail: true,
  },
  {
    label: "Guardrail demo: BP & sodium limit",
    query: "I am a BP patient with BMI 29, how much sodium can I eat?",
    isGuardrail: true,
  },
];

function createSlot(
  id: string,
  mode: "image" | "text",
  defaultText = "",
  grams = "100"
): SlotState {
  return {
    id,
    mode,
    textName: defaultText,
    grams,
    previewUrl: null,
    fileName: null,
    identifying: false,
    identifyError: null,
    provider: null,
    predictions: [],
    scanToken: 0,
  };
}

export function InputPanel({
  loading,
  userProfile,
  onUserProfileChange,
  onCompareText,
  onCompareMixed,
  onCompareMulti,
}: InputPanelProps) {
  const [textQuery, setTextQuery] = useState(
    "Compare 150g cooked quinoa vs 100g rolled oats"
  );
  const [slots, setSlots] = useState<SlotState[]>(() => [
    createSlot("slot-1", "image", ""),
    createSlot("slot-2", "text", "rolled oats"),
  ]);
  const [autoCompareImage, setAutoCompareImage] = useState(true);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [plateScanning, setPlateScanning] = useState(false);
  const [plateBanner, setPlateBanner] = useState<string | null>(null);
  const [plateError, setPlateError] = useState<string | null>(null);

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textQuery.trim() || loading) return;
    await onCompareText(textQuery.trim());
  };

  const handleChipClick = async (query: string) => {
    setTextQuery(query);
    if (!loading) {
      await onCompareText(query);
    }
  };

  const updateSlotAt = (
    index: number,
    updater: (prev: SlotState) => SlotState
  ) => {
    setSlots((prev) =>
      prev.map((item, idx) => (idx === index ? updater(item) : item))
    );
  };

  const handleAddSlot = () => {
    if (slots.length >= 8) return;
    setSlots((prev) => [...prev, createSlot(`slot-${Date.now()}`, "text", "")]);
  };

  const handleRemoveSlot = (index: number) => {
    if (slots.length <= 2) return;
    setSlots((prev) => prev.filter((_, idx) => idx !== index));
  };

  const runSlotComparison = async (currentSlots: SlotState[]) => {
    const valid = currentSlots.filter((s) => s.textName.trim().length > 0);
    if (valid.length < 2) return;

    if (valid.length === 2) {
      await onCompareMixed({
        food_a: valid[0].textName.trim(),
        grams_a: Math.max(1, Number(valid[0].grams) || 100),
        food_b: valid[1].textName.trim(),
        grams_b: Math.max(1, Number(valid[1].grams) || 100),
      });
    } else if (onCompareMulti) {
      await onCompareMulti(
        valid.map((s) => ({
          name: s.textName.trim(),
          grams: Math.max(1, Number(s.grams) || 100),
        }))
      );
    }
  };

  // Full Plate / Thali Scanner (1 photo -> splits into all dishes on the plate)
  const handleScanFullPlate = async (file: File) => {
    setPlateScanning(true);
    setPlateError(null);
    setPlateBanner(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(apiUrl("/api/identify-plate"), {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Could not scan plate items.");
      }
      const detectedItems: { name: string; grams: number }[] =
        data.items || [];
      if (detectedItems.length < 2) {
        throw new Error(
          "Only 1 item detected on plate. Use the single-food slot below instead."
        );
      }

      const newSlots = detectedItems
        .slice(0, 8)
        .map((item, idx) =>
          createSlot(
            `plate-${Date.now()}-${idx}`,
            "text",
            item.name,
            String(item.grams || 100)
          )
        );
      setSlots(newSlots);
      setPlateBanner(
        `${data.plate_summary || "Meal Plate"}: Detected ${newSlots.length} items (${newSlots
          .map((s) => `${s.textName} ${s.grams}g`)
          .join(", ")})`
      );

      if (autoCompareImage) {
        await runSlotComparison(newSlots);
      }
    } catch (err) {
      setPlateError(
        err instanceof Error ? err.message : "Full plate scan failed."
      );
    } finally {
      setPlateScanning(false);
    }
  };

  const handleIdentifyFile = async (index: number, file: File) => {
    const token = Date.now() + Math.random();
    const previewUrl = URL.createObjectURL(file);

    updateSlotAt(index, (prev) => {
      if (prev.previewUrl && prev.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return {
        ...prev,
        mode: "image",
        previewUrl,
        fileName: file.name,
        identifying: true,
        identifyError: null,
        predictions: [],
        provider: null,
        scanToken: token,
      };
    });

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(apiUrl("/api/identify-image"), {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || "Failed to identify food image.");
      }
      const data: IdentifyImageResponse = await res.json();
      const topPrediction = data.predictions[0]?.name || "";

      // If the image is a Thali/Platter, automatically switch to multi-item plate scan!
      if (/thali|platter|combo meal|buffet/i.test(topPrediction)) {
        updateSlotAt(index, (prev) =>
          prev.scanToken === token ? { ...prev, identifying: false } : prev
        );
        await handleScanFullPlate(file);
        return;
      }

      let latestSlotsSnapshot: SlotState[] = [];
      setSlots((prev) => {
        const updated = prev.map((s, idx) =>
          idx === index && s.scanToken === token
            ? {
                ...s,
                mode: "image" as const,
                previewUrl,
                fileName: file.name,
                identifying: false,
                provider: data.provider,
                predictions: data.predictions,
                textName: topPrediction || s.textName,
              }
            : s
        );
        latestSlotsSnapshot = updated;
        return updated;
      });

      if (autoCompareImage && topPrediction && latestSlotsSnapshot.length > 0) {
        await runSlotComparison(latestSlotsSnapshot);
      }
    } catch (err) {
      updateSlotAt(index, (prev) =>
        prev.scanToken === token
          ? {
              ...prev,
              identifying: false,
              identifyError:
                err instanceof Error ? err.message : "Image identification error.",
            }
          : prev
      );
    }
  };

  const handleSelectPrediction = async (index: number, predName: string) => {
    let latestSlotsSnapshot: SlotState[] = [];
    setSlots((prev) => {
      const updated = prev.map((s, idx) =>
        idx === index ? { ...s, textName: predName } : s
      );
      latestSlotsSnapshot = updated;
      return updated;
    });
    if (autoCompareImage && latestSlotsSnapshot.length > 0) {
      await runSlotComparison(latestSlotsSnapshot);
    }
  };

  const handleFileInput = (index: number, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleIdentifyFile(index, file);
    }
    e.target.value = "";
  };

  const handleDrop = (index: number, e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragOverIndex(null);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleIdentifyFile(index, file);
    }
  };

  const clearSlotImage = (index: number) => {
    updateSlotAt(index, (prev) => {
      if (prev.previewUrl && prev.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return {
        ...prev,
        previewUrl: null,
        fileName: null,
        predictions: [],
        provider: null,
        identifyError: null,
        scanToken: (prev.scanToken || 0) + 1,
      };
    });
  };

  const handleMixedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    await runSlotComparison(slots);
  };

  const filledCount = slots.filter((s) => s.textName.trim().length > 0).length;

  return (
    <section className="space-y-5 rounded-2xl border border-white/10 bg-[#101114]/90 p-6 shadow-2xl backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-wide text-zinc-100 uppercase">
            Scan &amp; Compare Multiple Foods
          </h2>
          <p className="text-xs text-zinc-400">
            Scan a full Thali / platter in 1 click, or compare 2 to 8 individual foods
          </p>
        </div>

        {/* Full Thali / Multi-Food Plate Scanner Button */}
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#ff6363]/50 bg-gradient-to-r from-[#ff6363]/20 to-orange-500/20 px-4 py-2.5 text-xs font-extrabold tracking-wide text-[#ff8585] uppercase shadow-lg shadow-[#ff6363]/10 transition hover:border-[#ff6363] hover:bg-[#ff6363]/30">
          {plateScanning ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#ff6363]" />
          ) : (
            <UtensilsCrossed className="h-4 w-4 text-[#ff6363]" />
          )}
          {plateScanning
            ? "Scanning All Plate Items..."
            : "Scan Full Thali / Plate (1 Photo)"}
          <input
            type="file"
            accept="image/*"
            disabled={plateScanning}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleScanFullPlate(f);
              e.target.value = "";
            }}
            className="hidden"
          />
        </label>
      </div>

      {plateBanner && (
        <div className="rounded-xl border border-[#57c1ff]/40 bg-emerald-950/50 px-4 py-2.5 text-xs font-medium text-emerald-200">
          {plateBanner}
        </div>
      )}

      {plateError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs font-medium text-rose-200">
          {plateError}
        </div>
      )}

      {/* Mode 1: Quick Text Comparison */}
      <form onSubmit={handleTextSubmit} className="space-y-3">
        <label
          htmlFor="text-comparison-input"
          className="block text-xs font-bold uppercase tracking-wider text-[#ff6363]"
        >
          Quick Text Comparison
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              id="text-comparison-input"
              type="text"
              value={textQuery}
              onChange={(e) => setTextQuery(e.target.value)}
              placeholder='e.g., "Compare 150g cooked quinoa vs 100g rolled oats" or "ragi vs moong dal"'
              className="w-full rounded-xl border border-white/15 bg-[#090a0c] py-3 pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#ff6363] focus:outline-none focus:ring-2 focus:ring-[#ff6363]/20"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !textQuery.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff6363] to-orange-600 px-6 py-3 text-sm font-extrabold tracking-wide text-black uppercase shadow-lg shadow-[#ff6363]/20 transition hover:from-[#ff6363] hover:to-orange-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRightLeft className="h-4 w-4" />
            )}
            Analyze Now
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400">
            <Sparkles className="h-3.5 w-3.5 text-[#ff6363]" />
            Try examples:
          </span>
          {DEMO_CHIPS.map((chip) => (
            <button
              key={chip.query}
              type="button"
              onClick={() => void handleChipClick(chip.query)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                chip.isGuardrail
                  ? "border-[#ff6363]/30 bg-[#ff6363]/10 text-[#ff8585] hover:bg-[#ff6363]/20"
                  : "border-white/15 bg-zinc-800/80 text-zinc-300 hover:border-[#ff6363]/50 hover:text-[#ff8585]"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </form>

      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-white/10" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-[#101114] px-3 text-[11px] font-bold tracking-widest text-zinc-500 uppercase">
            Or Upload Meal Photos / Add Multiple Foods ({slots.length} Slots)
          </span>
        </div>
      </div>

      {/* Mode 2: Dynamic Multi-Slot Image Upload & Mixed Mode */}
      <form onSubmit={handleMixedSubmit} className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          {slots.map((state, index) => {
            const labelLetter = String.fromCharCode(65 + index);
            const isFirst = index === 0;
            const badgeClasses = isFirst
              ? "border border-[#ff6363]/40 bg-[#ff6363]/15 text-[#ff8585]"
              : "border border-[#57c1ff]/40 bg-[#57c1ff]/15 text-[#8ad4ff]";

            return (
              <div
                key={state.id}
                className="rounded-xl border border-white/10 bg-[#090a0c]/70 p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wide uppercase ${badgeClasses}`}
                    >
                      Food {labelLetter}
                    </span>
                    <span className="text-xs font-medium text-zinc-400">
                      {state.mode === "image"
                        ? "Scan Food Photo"
                        : "Enter Food Name"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex rounded-lg border border-white/10 bg-[#101114] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          updateSlotAt(index, (prev) => ({
                            ...prev,
                            mode: "image",
                          }))
                        }
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                          state.mode === "image"
                            ? "bg-[#ff6363] text-white shadow-[0_0_16px_rgba(255,99,99,0.4)]"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <Camera className="h-3 w-3" />
                        Image
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSlotAt(index, (prev) => ({
                            ...prev,
                            mode: "text",
                          }))
                        }
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                          state.mode === "text"
                            ? "bg-[#ff6363] text-white shadow-[0_0_16px_rgba(255,99,99,0.4)]"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <FileText className="h-3 w-3" />
                        Text
                      </button>
                    </div>

                    {slots.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(index)}
                        title="Remove food slot"
                        className="rounded-lg border border-white/10 bg-[#101114] p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {state.mode === "image" && (
                  <div className="mb-3 space-y-2.5">
                    {!state.previewUrl ? (
                      <label
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverIndex(index);
                        }}
                        onDragLeave={() => setDragOverIndex(null)}
                        onDrop={(e) => handleDrop(index, e)}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
                          dragOverIndex === index
                            ? "border-[#ff6363] bg-[#ff6363]/10"
                            : "border-white/15 bg-[#101114]/60 hover:border-[#ff6363]/60 hover:bg-[#101114]"
                        }`}
                      >
                        <ImagePlus className="mb-1.5 h-6 w-6 text-[#ff6363]" />
                        <span className="text-xs font-medium text-zinc-200">
                          Drag &amp; drop Food {labelLetter} photo or{" "}
                          <span className="font-semibold text-[#ff6363] underline">
                            browse
                          </span>
                        </span>
                        <span className="mt-0.5 text-[11px] text-zinc-500">
                          Auto-splits into multiple items if you upload a Thali!
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleFileInput(index, e)}
                          className="hidden"
                        />
                      </label>
                    ) : (
                      <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#101114] p-2.5">
                        <img
                          src={state.previewUrl}
                          alt={`Uploaded Food ${labelLetter}`}
                          className="h-16 w-16 shrink-0 rounded-lg border border-white/15 object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-semibold text-zinc-200">
                              {state.fileName}
                            </p>
                            <button
                              type="button"
                              onClick={() => clearSlotImage(index)}
                              className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {state.identifying && (
                            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#ff6363]">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Scanning food image...
                            </p>
                          )}

                          {state.identifyError && (
                            <p className="mt-1 text-xs text-rose-400">
                              {state.identifyError}
                            </p>
                          )}

                          {state.provider && !state.identifying && (
                            <p className="mt-1 text-[11px] text-[#57c1ff]">
                              Detected ({state.provider})
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {state.predictions.length > 0 && (
                      <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#101114]/90 p-2.5">
                        <p className="text-[11px] font-medium text-zinc-400">
                          Detected Matches (click to switch):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {state.predictions.map((pred) => {
                            const selected =
                              state.textName.trim().toLowerCase() ===
                              pred.name.toLowerCase();
                            return (
                              <button
                                key={pred.name}
                                type="button"
                                onClick={() =>
                                  void handleSelectPrediction(index, pred.name)
                                }
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                                  selected
                                    ? "border-[#ff6363] bg-[#ff6363] text-white shadow-[0_0_16px_rgba(255,99,99,0.4)]"
                                    : "border-white/15 bg-zinc-800 text-zinc-300 hover:border-[#ff6363]/50 hover:text-[#ff8585]"
                                }`}
                              >
                                {selected && <Check className="h-3 w-3" />}
                                {pred.name}
                                <span className="opacity-75">
                                  ({Math.round(pred.confidence * 100)}%)
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                      {state.mode === "image"
                        ? `Detected / Edited Food ${labelLetter}`
                        : `Food ${labelLetter} Name`}
                    </label>
                    <input
                      type="text"
                      value={state.textName}
                      onChange={(e) =>
                        updateSlotAt(index, (prev) => ({
                          ...prev,
                          textName: e.target.value,
                        }))
                      }
                      placeholder="e.g., masala dosa, paneer, banana..."
                      className="w-full rounded-lg border border-white/15 bg-[#101114] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#ff6363] focus:outline-none focus:ring-2 focus:ring-[#ff6363]/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                      Portion (g)
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="any"
                      value={state.grams}
                      onChange={(e) =>
                        updateSlotAt(index, (prev) => ({
                          ...prev,
                          grams: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-white/15 bg-[#101114] px-3 py-2 text-sm font-mono text-zinc-100 focus:border-[#ff6363] focus:outline-none focus:ring-2 focus:ring-[#ff6363]/20"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleAddSlot}
              disabled={slots.length >= 8}
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#ff6363]/50 bg-[#ff6363]/10 px-4 py-2 text-xs font-bold tracking-wide text-[#ff8585] uppercase transition hover:bg-[#ff6363]/20 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Add Another Food ({slots.length}/8)
            </button>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
              <input
                type="checkbox"
                checked={autoCompareImage}
                onChange={(e) => setAutoCompareImage(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-white/15 bg-[#101114] text-[#ff6363] focus:ring-[#ff6363]"
              />
              Auto-analyze after photo scan
            </label>
          </div>

          <button
            type="submit"
            disabled={loading || filledCount < 2}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff6363] to-orange-600 px-5 py-2.5 text-sm font-extrabold tracking-wide text-black uppercase shadow-lg shadow-[#ff6363]/20 transition hover:from-[#ff6363] hover:to-orange-500 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRightLeft className="h-4 w-4" />
            )}
            Compare {filledCount} Foods Now
          </button>
        </div>
      </form>

      {/* Full User Profile Context Filter */}
      <ContextFilter profile={userProfile} onChange={onUserProfileChange} />
    </section>
  );
}