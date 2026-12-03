import { apiUrl } from './api';
import { useEffect, useState } from 'react';
import {
  Sparkles,
  Scale,
  Activity,
  AlertCircle,
  CheckCircle2,
  Command,
  ShieldCheck,
} from 'lucide-react';
import {
  CompareResponse,
  FocusLens,
  UserProfile,
} from './types';
import NutriScene3D from './components/NutriScene3D';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import {
  InputPanel,
  MultiFoodSlotPayload,
} from './components/InputPanel';
import { ComparisonTable } from './components/ComparisonTable';
import { ModelVerdictCard } from './components/ModelVerdictCard';
import { NutrientChart } from './components/NutrientChart';
import { ExplanationCard } from './components/ExplanationCard';
import { FinalReportCard } from './components/FinalReportCard';
import { SourceLinksCard } from './components/SourceLinksCard';
import { GuardrailBanner } from './components/GuardrailBanner';
import {
  MultiCompareResponse,
  MultiComparisonView,
} from './components/MultiComparisonView';
import { AIAgentSidebar } from './components/AIAgentSidebar';

export function App() {
  const [backendReady, setBackendReady] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'compare' | 'multi'>('compare');
  const [compareData, setCompareData] = useState<CompareResponse | null>(null);
  const [multiData, setMultiData] = useState<MultiCompareResponse | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfile>({
    age: 21,
    height_cm: 175,
    weight_kg: 70,
    activity_level: 'moderate',
    health_contexts: ['general_wellness'],
    goal: 'balanced',
  });

  const [cmdOpen, setCmdOpen] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/health'))
      .then((res) => (res.ok ? res.json() : Promise.reject(res.statusText)))
      .then(() => {
        if (active) setBackendReady(true);
      })
      .catch(() => {
        if (active) setBackendReady(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 1. Natural language comparison -> POST /api/compare
  const handleCompareText = async (
    query: string,
    overrideLens?: FocusLens | null
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/compare'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          profile: userProfile,
          focus_lens: overrideLens ?? null,
        }),
      });
      const data: CompareResponse = await res.json();
      if (!res.ok) {
        throw new Error((data as any)?.detail || 'Failed to compare foods.');
      }
      setCompareData(data);
      setViewMode('compare');
    } catch (err: any) {
      setError(err?.message || 'Unable to reach NutriSCAN backend.');
    } finally {
      setLoading(false);
    }
  };

  // 2. Structured / photo-identified 2-food comparison -> POST /api/compare
  const handleCompareMixed = async (payload: {
    food_a: string;
    grams_a: number;
    food_b: string;
    grams_b: number;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/compare'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          profile: userProfile,
        }),
      });
      const data: CompareResponse = await res.json();
      if (!res.ok) {
        throw new Error((data as any)?.detail || 'Failed to run comparison.');
      }
      setCompareData(data);
      setViewMode('compare');
    } catch (err: any) {
      setError(err?.message || 'Comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  // 3. Multi-item plate / Thali comparison -> POST /api/compare-multi
  const handleCompareMulti = async (foods: MultiFoodSlotPayload[]) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/compare-multi'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          foods,
          profile: userProfile,
        }),
      });
      const data: MultiCompareResponse = await res.json();
      if (!res.ok) {
        throw new Error((data as any)?.detail || 'Multi-item comparison failed.');
      }
      setMultiData(data);
      setViewMode('multi');
    } catch (err: any) {
      setError(err?.message || 'Multi-item comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  const sceneAccent: 'default' | 'healthy' | 'warning' = loading
    ? 'warning'
    : compareData?.status === 'ok' || multiData?.status === 'ok'
    ? 'healthy'
    : 'default';

  const comp = compareData?.comparison;
  const rules = compareData?.rules_analysis;

  const activeContext: Record<string, unknown> | null =
    viewMode === 'compare' && compareData
      ? (compareData as unknown as Record<string, unknown>)
      : viewMode === 'multi' && multiData
      ? (multiData as unknown as Record<string, unknown>)
      : null;

  return (
    <div className="min-h-screen bg-[#07080a] text-[#f4f4f6] relative selection:bg-[#ff6363]/30">
      {/* Raycast Red + Blue Diagonal Beams & 3D Molecular Background */}
      <div className="raycast-hero-beams" />
      <NutriScene3D isAnalyzing={loading} accentMode={sceneAccent} />

      {/* Sticky Frosted Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#07080a]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Brand Logo */}
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#ff6363] to-[#57c1ff] flex items-center justify-center shadow-[0_0_18px_rgba(255,99,99,0.45)]">
              <span className="text-black font-bold text-xs tracking-tighter">N</span>
            </div>
            <span className="font-semibold tracking-tight text-white text-base">
              NutriSCAN
            </span>
            <span className="hidden md:inline-flex items-center px-2 py-0.5 text-[11px] font-mono-code rounded-full bg-[#ff6363]/15 text-[#ff6363] border border-[#ff6363]/30">
              AI Vision + RAG
            </span>
          </div>

          {/* Center Raycast Command Palette Trigger */}
          <button
            onClick={() => setCmdOpen(true)}
            className="hidden sm:flex items-center justify-between w-64 lg:w-80 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-[#9c9c9d] transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              <Command className="w-3.5 h-3.5 text-[#ff6363]" />
              Quick compare Indian meals...
            </span>
            <span className="ray-kbd">Ctrl K</span>
          </button>

          {/* Right Status Pill + Quick Launch CTA */}
          <div className="flex items-center gap-2.5">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border ${
                backendReady
                  ? 'text-[#57c1ff] bg-[#57c1ff]/10 border-[#57c1ff]/30'
                  : 'text-[#ff6363] bg-[#ff6363]/10 border-[#ff6363]/30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  backendReady ? 'bg-[#57c1ff] animate-pulse' : 'bg-[#ff6363]'
                }`}
              />
              {backendReady ? 'AI Vision + RAG Ready' : 'Connecting API...'}
            </span>

            <button
              onClick={() => setCmdOpen(true)}
              className="ray-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#ff6363]" />
              <span>Quick Presets</span>
            </button>
          </div>
        </div>
      </header>

      {/* Raycast Red + Blue Hero Section */}
      <section className="relative z-10 max-w-5xl mx-auto pt-9 pb-5 px-4 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-xs text-[#cecece] mb-3.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#57c1ff]" />
          USDA FDC • ICMR-NIN IFCT 2017 • CDC NHANES 2017–2018
        </div>

        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.12]">
          Compare every meal at{' '}
          <span className="bg-gradient-to-r from-[#ff6363] via-[#ffffff] to-[#57c1ff] bg-clip-text text-transparent">
            command-line speed.
          </span>
        </h1>

        <p className="mt-2.5 text-sm sm:text-base text-[#9c9c9d] max-w-2xl mx-auto">
          Snap food photos, scan a full multi-item Thali, or run natural-language nutrient
          benchmarks grounded in verified clinical survey cohorts.
        </p>
      </section>

      {/* Main Bento Workspace */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pb-24 space-y-6">
        {/* Error Banner */}
        {error && (
          <div className="ray-card border-[#ff6363]/40 bg-[#ff6363]/10 px-4 py-3 flex items-center justify-between text-xs text-[#ffb4b4]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#ff6363] shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => setError(null)}
              className="text-[#ff6363] hover:underline font-medium"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Multimodal Input, Photo Vision & Context Profile Panel */}
        <section className="ray-card p-5 sm:p-6">
          <InputPanel
            loading={loading}
            userProfile={userProfile}
            onUserProfileChange={setUserProfile}
            onCompareText={(q) => handleCompareText(q)}
            onCompareMixed={handleCompareMixed}
            onCompareMulti={handleCompareMulti}
          />
        </section>

        {/* Guardrail & Clinical Disclaimer Banner */}
        {compareData?.guardrail && (
          <GuardrailBanner
            guardrail={compareData.guardrail}
            onTrySuggestion={(suggestion, lens) =>
              handleCompareText(suggestion, lens)
            }
          />
        )}

        {/* 2-Food Comparison Bento Grid */}
        {viewMode === 'compare' &&
          compareData?.status === 'ok' &&
          comp &&
          rules && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {rules.model_assessment && (
                  <div className="lg:col-span-5 ray-card p-5 sm:p-6">
                    <ModelVerdictCard
                      foodA={comp.food_a}
                      foodB={comp.food_b}
                      assessment={rules.model_assessment}
                      suggestions={rules.suggestions || []}
                    />
                  </div>
                )}

                <div
                  className={`${
                    rules.model_assessment ? 'lg:col-span-7' : 'lg:col-span-12'
                  } ray-card p-5 sm:p-6`}
                >
                  <NutrientChart
                    foodA={comp.food_a}
                    foodB={comp.food_b}
                    rows={comp.rows}
                    focusLens={comp.focus_lens}
                  />
                </div>
              </div>

              <div className="ray-card p-5 sm:p-6 overflow-x-auto">
                <ComparisonTable
                  foodA={comp.food_a}
                  foodB={comp.food_b}
                  rows={comp.rows}
                  nhanesContext={comp.nhanes_context}
                  rulesAnalysis={rules}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {compareData.explanation && (
                  <div className="lg:col-span-7 ray-card p-5 sm:p-6">
                    <ExplanationCard
                      text={compareData.explanation.text}
                      profileContextSummary={
                        compareData.explanation.profile_context_summary
                      }
                      bulletPoints={compareData.explanation.bullet_points}
                      provider={compareData.explanation.provider}
                    />
                  </div>
                )}

                <div
                  className={`${
                    compareData.explanation ? 'lg:col-span-5' : 'lg:col-span-12'
                  } space-y-6`}
                >
                  {rules.final_report && (
                    <div className="ray-card p-5 sm:p-6">
                      <FinalReportCard report={rules.final_report} />
                    </div>
                  )}

                  <div className="ray-card p-5 sm:p-6">
                    <SourceLinksCard
                      foodA={comp.food_a}
                      foodB={comp.food_b}
                      nhanesContext={comp.nhanes_context}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

        {/* Multi-Food Plate / Thali Comparison View */}
        {viewMode === 'multi' && multiData && (
          <section className="ray-card p-5 sm:p-6">
            <MultiComparisonView data={multiData} />
          </section>
        )}

        {/* Empty State Feature Bento Cards (Red & Blue Accents) */}
        {!compareData && !multiData && !loading && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="ray-card p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono-code text-[#ff6363]">01 / VISION</span>
                <Scale className="w-4 h-4 text-[#ff6363]" />
              </div>
              <h3 className="text-sm font-semibold text-white">Photo + Text Multimodal</h3>
              <p className="mt-1 text-xs text-[#9c9c9d] leading-relaxed">
                Upload two dish photos, snap a full Indian Thali, or type a natural-language
                portion query for instant nutrient scaling.
              </p>
            </div>

            <div className="ray-card p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono-code text-[#57c1ff]">02 / BENCHMARK</span>
                <Activity className="w-4 h-4 text-[#57c1ff]" />
              </div>
              <h3 className="text-sm font-semibold text-white">CDC NHANES &amp; IFCT RAG</h3>
              <p className="mt-1 text-xs text-[#9c9c9d] leading-relaxed">
                Every nutrient is benchmarked against USDA FoodData Central, ICMR-NIN IFCT
                2017, and age/BMI-matched NHANES medians.
              </p>
            </div>

            <div className="ray-card p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono-code text-[#ff6363]">03 / COMMAND</span>
                <CheckCircle2 className="w-4 h-4 text-[#57c1ff]" />
              </div>
              <h3 className="text-sm font-semibold text-white">Raycast Command Launcher</h3>
              <p className="mt-1 text-xs text-[#9c9c9d] leading-relaxed">
                Press <span className="ray-kbd mx-0.5">Ctrl</span> +{' '}
                <span className="ray-kbd mx-0.5">K</span> anywhere to trigger instant preset
                comparisons or multi-item Thali benchmarks.
              </p>
            </div>
          </section>
        )}
      </main>

      {/* Floating NutriSCAN AI Copilot Sidebar */}
      <AIAgentSidebar
        userProfile={userProfile}
        activeComparisonContext={activeContext}
      />

      {/* Raycast Ctrl+K Command Palette */}
      <CommandPaletteModal
        isOpen={cmdOpen}
        onClose={() => setCmdOpen(false)}
        actions={[
          {
            id: 'paneer-vs-egg',
            title: 'Compare 100g Paneer vs 100g Boiled Egg',
            subtitle: 'High-protein vegetarian vs egg macro & micronutrient benchmark',
            shortcut: '1',
            category: 'Quick Compare',
            onSelect: () =>
              handleCompareMixed({
                food_a: 'Paneer',
                grams_a: 100,
                food_b: 'Boiled Egg',
                grams_b: 100,
              }),
          },
          {
            id: 'dosa-vs-poori',
            title: 'Compare 150g Masala Dosa vs 150g Poori',
            subtitle: 'South vs North Indian breakfast calorie, fat & fiber check',
            shortcut: '2',
            category: 'Quick Compare',
            onSelect: () =>
              handleCompareMixed({
                food_a: 'Masala Dosa',
                grams_a: 150,
                food_b: 'Poori',
                grams_b: 150,
              }),
          },
          {
            id: 'quinoa-vs-oats',
            title: 'Compare 150g Cooked Quinoa vs 100g Rolled Oats',
            subtitle: 'Complex carb, fiber, iron & sustained energy comparison',
            shortcut: '3',
            category: 'Quick Compare',
            onSelect: () =>
              handleCompareText('150g cooked quinoa vs 100g rolled oats'),
          },
          {
            id: 'thali-preset',
            title: 'Benchmark Full South Indian Thali (4 Items)',
            subtitle: 'Idli, Masala Dosa, Sambar & Coconut Chutney multi-plate matrix',
            shortcut: 'T',
            category: 'Vision & AI',
            onSelect: () =>
              handleCompareMulti([
                { name: 'Idli', grams: 120 },
                { name: 'Masala Dosa', grams: 150 },
                { name: 'Sambar', grams: 150 },
                { name: 'Coconut Chutney', grams: 40 },
              ]),
          },
        ]}
      />
    </div>
  );
}

export default App;
