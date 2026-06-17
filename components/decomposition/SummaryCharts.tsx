"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { useDecompositionStore } from "@/store/useDecompositionStore";

export function SummaryCharts() {
  const { trees, activeTreeId, compareTreeId } = useDecompositionStore();
  const activeTree = trees.find((tree) => tree.id === activeTreeId);
  const compareTree = trees.find((tree) => tree.id === compareTreeId);
  const isClient = typeof window !== "undefined";

  const chartData = [
    {
      name: activeTree?.scenario ?? "Actual",
      sales: activeTree?.root.value ?? 0,
    },
    {
      name: compareTree?.scenario ?? "Compare",
      sales: compareTree?.root.value ?? 0,
    },
  ];

  return (
    <Card className="p-5">
      <div className="mb-4 space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--muted-foreground)]">Snapshot</p>
        <h3 className="text-lg font-semibold">Scenario comparison</h3>
      </div>
      <div className="h-72">
        {isClient ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barCategoryGap={24}>
              <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#d6c7af" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} />
              <Tooltip />
              <Bar dataKey="sales" fill="var(--chart-1)" radius={[12, 12, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : null}
      </div>
    </Card>
  );
}
