"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useDecompositionStore } from "@/store/useDecompositionStore";

export function TreeToolbar() {
  const { trees, activeTreeId, compareTreeId, setActiveTree, setCompareTree, resetDemoData } = useDecompositionStore();

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="block font-medium">Primary scenario</span>
            <select
              value={activeTreeId}
              onChange={(event) => setActiveTree(event.target.value)}
              className="h-11 min-w-64 rounded-2xl border border-[color:var(--border)] bg-white px-4"
            >
              {trees.map((tree) => (
                <option key={tree.id} value={tree.id}>
                  {tree.scenario}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="block font-medium">Compare against</span>
            <select
              value={compareTreeId}
              onChange={(event) => setCompareTree(event.target.value)}
              className="h-11 min-w-64 rounded-2xl border border-[color:var(--border)] bg-white px-4"
            >
              {trees.map((tree) => (
                <option key={tree.id} value={tree.id}>
                  {tree.scenario}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Button variant="secondary" onClick={resetDemoData}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Reset Demo Data
        </Button>
      </div>
    </Card>
  );
}
