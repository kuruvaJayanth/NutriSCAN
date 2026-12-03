import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ComparedFoodSummary, FocusLens, NutrientComparisonRow } from "../types";

interface NutrientChartProps {
  foodA: ComparedFoodSummary;
  foodB: ComparedFoodSummary;
  rows: NutrientComparisonRow[];
  focusLens?: FocusLens;
}

type ChartGroup = "macros" | "electrolytes" | "iron" | "energy";

export function NutrientChart({
  foodA,
  foodB,
  rows,
  focusLens = "balanced",
}: NutrientChartProps) {
  const [group, setGroup] = useState<ChartGroup>("macros");

  useEffect(() => {
    if (focusLens === "sodium_potassium") setGroup("electrolytes");
    else if (focusLens === "iron_calcium") setGroup("iron");
    else if (focusLens === "protein_energy") setGroup("macros");
    else if (focusLens === "carb_fiber") setGroup("macros");
  }, [focusLens]);

  const filteredKeys: Record<ChartGroup, string[]> = {
    macros: ["protein_g", "carbs_g", "fiber_g", "sugar_g", "fat_g"],
    electrolytes: ["sodium_mg", "potassium_mg", "calcium_mg"],
    iron: ["iron_mg"],
    energy: ["energy_kcal"],
  };

  const chartData = rows
    .filter((r) => filteredKeys[group].includes(r.key))
    .map((r) => ({
      name: `${r.label} (${r.unit})`,
      [foodA.name]: r.food_a_value ?? 0,
      [foodB.name]: r.food_b_value ?? 0,
    }));

  const labelA = `${foodA.name} (${foodA.portion_g}g)`;
  const labelB = `${foodB.name} (${foodB.portion_g}g)`;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#101114]/90 p-5 shadow-2xl backdrop-blur-md">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold tracking-wide text-zinc-100 uppercase">
            Visual Nutrient Profile
          </h3>
          <p className="text-xs text-zinc-400">
            Portion-scaled comparison chart grouped by unit scale
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-lg border border-white/10 bg-[#090a0c] p-1 text-xs font-semibold">
          {(
            [
              { id: "macros", label: "Macros (g)" },
              { id: "electrolytes", label: "Na / K / Ca (mg)" },
              { id: "iron", label: "Iron (mg)" },
              { id: "energy", label: "Energy (kcal)" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setGroup(tab.id)}
              className={`rounded-md px-2.5 py-1 transition ${
                group === tab.id
                  ? "bg-[#ff6363] text-white shadow-[0_0_16px_rgba(255,99,99,0.4)] shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: "#a1a1aa" }}
              axisLine={{ stroke: "#3f3f46" }}
            />
            <YAxis
              tick={{ fontSize: 12, fill: "#a1a1aa" }}
              axisLine={{ stroke: "#3f3f46" }}
            />
            <Tooltip
              cursor={{ fill: "rgba(255, 255, 255, 0.04)" }}
              contentStyle={{
                backgroundColor: "#09090b",
                borderRadius: "12px",
                borderColor: "#3f3f46",
                color: "#f4f4f5",
                fontSize: "12px",
              }}
              itemStyle={{ color: "#e4e4e7" }}
            />
            <Legend wrapperStyle={{ fontSize: "12px", color: "#d4d4d8" }} />
            <Bar
              dataKey={foodA.name}
              name={labelA}
              fill="#ff6363"
              radius={[6, 6, 0, 0]}
              maxBarSize={48}
            />
            <Bar
              dataKey={foodB.name}
              name={labelB}
              fill="#57c1ff"
              radius={[6, 6, 0, 0]}
              maxBarSize={48}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}