"use client";

import { Layers3, Sigma, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { analysisQuestionPresets } from "@/lib/analysis-guidance";
import { decompositionTemplateList } from "@/lib/decomposition-templates";
import { filterDefinitions, getMetricDefinition, rootMetricIds } from "@/lib/metrics";
import { useDecompositionStore } from "@/store/useDecompositionStore";

export function SemanticControlBar() {
  const { rootMetricId, templateId, setRootMetric, setTemplate, filters, resetDemoData } = useDecompositionStore();

  const activeQuestionId =
    analysisQuestionPresets.find(
      (preset) => preset.rootMetricId === rootMetricId && preset.templateId === templateId,
    )?.id ?? null;

  const activeFilterChips = filterDefinitions.flatMap((filter) =>
    (filters[filter.id] ?? []).map((value) => ({
      id: `${filter.id}-${value}`,
      label: filter.label,
      value,
    })),
  );

  return (
    <Card className="overflow-hidden">
      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">
              Start from a question
            </p>
            <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">
              Choose the business question first. The workspace will align the metric and decomposition path for you.
            </p>
          </div>
          <div className="rounded-full border border-dashed border-[color:var(--border)] bg-white/65 px-3 py-1.5 text-xs text-[color:var(--muted-foreground)]">
            <Sparkles className="mr-1.5 inline h-3.5 w-3.5" />
            Derived from filtered sample rows
          </div>
        </div>

        <div className="grid gap-2 lg:grid-cols-2 xl:grid-cols-5">
          {analysisQuestionPresets.map((preset) => {
            const active = preset.id === activeQuestionId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setRootMetric(preset.rootMetricId);
                  setTemplate(preset.templateId);
                }}
                className={`rounded-[18px] border px-3 py-3 text-left transition ${
                  active
                    ? "border-[#17112b] bg-[#17112b] text-white"
                    : "border-[color:var(--border)] bg-white/78 hover:bg-black/5"
                }`}
              >
                <p className="text-sm font-semibold">{preset.label}</p>
                <p className={`mt-1 text-[11px] leading-5 ${active ? "text-white/78" : "text-[color:var(--muted-foreground)]"}`}>
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <label className="space-y-2 text-sm">
            <span className="flex items-center gap-2 font-medium">
              <Sigma className="h-4 w-4" />
              Root metric
            </span>
            <select
              value={rootMetricId}
              onChange={(event) => setRootMetric(event.target.value)}
              className="h-10 w-full rounded-xl border border-[color:var(--border)] bg-white px-3 text-sm"
            >
              {rootMetricIds.map((metricId) => (
                <option key={metricId} value={metricId}>
                  {getMetricDefinition(metricId)?.label ?? metricId}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm">
            <span className="flex items-center gap-2 font-medium">
              <Layers3 className="h-4 w-4" />
              Template
            </span>
            <select
              value={templateId}
              onChange={(event) => setTemplate(event.target.value)}
              className="h-10 w-full rounded-xl border border-[color:var(--border)] bg-white px-3 text-sm"
            >
              {decompositionTemplateList.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end">
            <Button variant="secondary" onClick={resetDemoData} className="h-10 rounded-full px-4">
              Reset Analysis
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeFilterChips.length > 0 ? (
            activeFilterChips.map((chip) => (
              <span
                key={chip.id}
                className="rounded-full border border-[color:var(--border)] bg-white px-3 py-1 text-[11px] text-[color:var(--muted-foreground)]"
              >
                {chip.label}: <span className="font-medium text-[color:var(--foreground)]">{chip.value}</span>
              </span>
            ))
          ) : (
            <span className="text-sm text-[color:var(--muted-foreground)]">No active filters selected.</span>
          )}
        </div>
      </div>
    </Card>
  );
}
