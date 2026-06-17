"use client";

import { useMemo } from "react";
import { DecompositionWorkspace } from "@/components/decomposition/DecompositionWorkspace";
import { SemanticControlBar } from "@/components/decomposition/SemanticControlBar";
import { FilterRail } from "@/components/filters/FilterRail";
import { Card } from "@/components/ui/card";
import {
  buildCategoryBenchmarkFilters,
  buildTreeFromTemplate,
  evaluateMetric,
  filterRows,
  summarizeNodeAnswer,
} from "@/lib/analytics";
import { findNode, formatMetricValue, formatNodeValue } from "@/lib/calculations";
import { getBranchFamilyForMetric } from "@/lib/branch-family-registry";
import {
  buildCategoryContextSnapshot,
  buildCompetitorContextSnapshot,
  buildTimeContextSnapshot,
} from "@/lib/context-snapshots";
import { getDecompositionTemplate } from "@/lib/decomposition-templates";
import { getMetricDefinition } from "@/lib/metrics";
import { sampleDataFilterOptions, sampleDataRows } from "@/lib/sample-data";
import { useDecompositionStore } from "@/store/useDecompositionStore";

const compactItemLabel = (value?: string | null) => {
  if (!value) return "No item result";
  return value.length > 14 ? `${value.slice(0, 8)}...${value.slice(-4)}` : value;
};

const familyTone = (familyId: string | null) => {
  switch (familyId) {
    case "base_lifecycle":
    case "base_commercial":
      return {
        shell: "bg-[linear-gradient(135deg,rgba(240,253,250,0.94),rgba(230,247,242,0.92))]",
        card: "border-teal-100 bg-[rgba(247,255,252,0.92)]",
        accent: "text-teal-700",
        badge: "border-teal-200 bg-teal-50 text-teal-700",
      };
    case "incremental_lifecycle":
    case "incremental_established":
      return {
        shell: "bg-[linear-gradient(135deg,rgba(255,247,237,0.96),rgba(252,238,223,0.92))]",
        card: "border-orange-100 bg-[rgba(255,252,247,0.94)]",
        accent: "text-orange-700",
        badge: "border-orange-200 bg-orange-50 text-orange-700",
      };
    case "promo_mechanics":
      return {
        shell: "bg-[linear-gradient(135deg,rgba(255,251,235,0.96),rgba(250,244,224,0.92))]",
        card: "border-amber-100 bg-[rgba(255,252,244,0.94)]",
        accent: "text-amber-700",
        badge: "border-amber-200 bg-amber-50 text-amber-700",
      };
    case "commercial_drivers":
      return {
        shell: "bg-[linear-gradient(135deg,rgba(239,246,255,0.96),rgba(230,240,252,0.92))]",
        card: "border-sky-100 bg-[rgba(247,251,255,0.94)]",
        accent: "text-sky-700",
        badge: "border-sky-200 bg-sky-50 text-sky-700",
      };
    default:
      return {
        shell: "bg-[linear-gradient(135deg,rgba(255,255,255,0.84),rgba(244,234,219,0.92))]",
        card: "border-[color:var(--border)] bg-[rgba(255,255,255,0.9)]",
        accent: "text-[color:var(--foreground)]",
        badge: "border-[color:var(--border)] bg-white/85 text-[color:var(--muted-foreground)]",
      };
  }
};

const familyAwareCopy = (familyId: string | null) => {
  switch (familyId) {
    case "base_lifecycle":
      return {
        leadLabel: "Lead lifecycle",
        secondaryLabel: "Secondary lifecycle",
        topBrandLabel: "Top brand in base",
        topItemLabel: "Most exposed base SKU",
        positiveItemLabel: "Positive base SKU",
        negativeItemLabel: "Negative base SKU",
        summary: (lead: string, timeRead: string, categoryRead: string, competitorRead: string) =>
          `${lead} is the biggest base lifecycle branch. ${timeRead}. ${categoryRead}. ${competitorRead}.`,
      };
    case "incremental_lifecycle":
      return {
        leadLabel: "Lead incr branch",
        secondaryLabel: "Secondary incr branch",
        topBrandLabel: "Top brand in incr",
        topItemLabel: "Most exposed incr SKU",
        positiveItemLabel: "Positive incr SKU",
        negativeItemLabel: "Negative incr SKU",
        summary: (lead: string, timeRead: string, categoryRead: string, competitorRead: string) =>
          `${lead} is the biggest incremental lifecycle branch. ${timeRead}. ${categoryRead}. ${competitorRead}.`,
      };
    case "incremental_established":
      return {
        leadLabel: "Lead incr driver",
        secondaryLabel: "Secondary incr driver",
        topBrandLabel: "Top brand in estab",
        topItemLabel: "Most exposed estab SKU",
        positiveItemLabel: "Positive estab SKU",
        negativeItemLabel: "Negative estab SKU",
        summary: (lead: string, timeRead: string, categoryRead: string, competitorRead: string) =>
          `${lead} is the strongest established incremental driver. ${timeRead}. ${categoryRead}. ${competitorRead}.`,
      };
    case "promo_mechanics":
      return {
        leadLabel: "Lead mechanic",
        secondaryLabel: "Secondary mechanic",
        topBrandLabel: "Top brand in promo",
        topItemLabel: "Most exposed promo SKU",
        positiveItemLabel: "Positive promo SKU",
        negativeItemLabel: "Negative promo SKU",
        summary: (lead: string, timeRead: string, categoryRead: string, competitorRead: string) =>
          `${lead} is the biggest promo mechanic. ${timeRead}. ${categoryRead}. ${competitorRead}.`,
      };
    case "commercial_drivers":
      return {
        leadLabel: "Lead driver",
        secondaryLabel: "Secondary driver",
        topBrandLabel: "Top commercial brand",
        topItemLabel: "Most exposed driver SKU",
        positiveItemLabel: "Positive driver SKU",
        negativeItemLabel: "Negative driver SKU",
        summary: (lead: string, timeRead: string, categoryRead: string, competitorRead: string) =>
          `${lead} is the biggest commercial driver in the selected branch. ${timeRead}. ${categoryRead}. ${competitorRead}.`,
      };
    default:
      return {
        leadLabel: "Lead branch",
        secondaryLabel: "Secondary branch",
        topBrandLabel: "Top brand",
        topItemLabel: "Top item",
        positiveItemLabel: "Positive item",
        negativeItemLabel: "Negative item",
        summary: (lead: string, timeRead: string, categoryRead: string, competitorRead: string) =>
          `${lead} is the biggest visible branch. ${timeRead}. ${categoryRead}. ${competitorRead}.`,
      };
  }
};

export default function DashboardPage() {
  const { trees, activeTreeId, compareTreeId, rootMetricId, templateId, filters, selectedDerivedNodeId } =
    useDecompositionStore();
  const compareTree = trees.find((tree) => tree.id === compareTreeId);
  const rootMetric = getMetricDefinition(rootMetricId);
  const template = getDecompositionTemplate(templateId);
  const filteredRows = useMemo(() => filterRows(sampleDataRows, filters), [filters]);
  const benchmarkRows = useMemo(
    () => filterRows(sampleDataRows, buildCategoryBenchmarkFilters(filters)),
    [filters],
  );
  const derivedTree = useMemo(
    () => buildTreeFromTemplate(templateId, rootMetricId, filteredRows),
    [filteredRows, rootMetricId, templateId],
  );
  const effectiveSelectedNode = useMemo(() => {
    if (!selectedDerivedNodeId) {
      return derivedTree.root;
    }

    return findNode(derivedTree.root, selectedDerivedNodeId) ?? derivedTree.root;
  }, [derivedTree.root, selectedDerivedNodeId]);
  const selectedMetricId =
    typeof effectiveSelectedNode.metadata?.metricId === "string"
      ? effectiveSelectedNode.metadata.metricId
      : rootMetricId;
  const selectedMetricDefinition = getMetricDefinition(selectedMetricId);
  const selectedBranchFamily = useMemo(() => getBranchFamilyForMetric(selectedMetricId), [selectedMetricId]);
  const compareValue = useMemo(() => evaluateMetric("dollar_ya", filteredRows), [filteredRows]);
  const answerSummary = useMemo(
    () => summarizeNodeAnswer(derivedTree, effectiveSelectedNode.id, filteredRows),
    [derivedTree, effectiveSelectedNode.id, filteredRows],
  );
  const timeContextSnapshot = useMemo(
    () =>
      buildTimeContextSnapshot({
        metricId: selectedMetricId,
        allRows: sampleDataRows,
        filters,
        periods: sampleDataFilterOptions.periods,
      }),
    [filters, selectedMetricId],
  );
  const categoryContextSnapshot = useMemo(
    () =>
      buildCategoryContextSnapshot({
        metricId: selectedMetricId,
        selectedRows: filteredRows,
        categoryRows: benchmarkRows,
      }),
    [benchmarkRows, filteredRows, selectedMetricId],
  );
  const competitorContextSnapshot = useMemo(() => {
    const hierarchyPriority = [
      { filterId: "gm_sub_brand", field: "GM_SUB_BRAND" as const },
      { filterId: "gm_brand", field: "GM_BRAND" as const },
      { filterId: "gm_manuf", field: "GM_MANUF" as const },
    ];
    const selectedHierarchy =
      hierarchyPriority.find(({ filterId }) => (filters[filterId] ?? []).length > 0) ??
      hierarchyPriority[hierarchyPriority.length - 1];
    const selectedEntity = (filters[selectedHierarchy.filterId] ?? [])[0];

    if (!selectedEntity) {
      return null;
    }

    return buildCompetitorContextSnapshot({
      metricId: selectedMetricId,
      rows: filterRows(sampleDataRows, {
        ...filters,
        gm_manuf: selectedHierarchy.field === "GM_MANUF" ? [] : filters.gm_manuf ?? [],
        gm_brand: selectedHierarchy.field === "GM_BRAND" ? [] : filters.gm_brand ?? [],
        gm_sub_brand: selectedHierarchy.field === "GM_SUB_BRAND" ? [] : filters.gm_sub_brand ?? [],
      }),
      competitorField: selectedHierarchy.field,
      selectedEntity,
    });
  }, [filters, selectedMetricId]);
  const activeFilterSummary = Object.entries(filters)
    .filter(([, values]) => values.length > 0)
    .slice(0, 4)
    .map(([, values]) => values.join(", "))
    .join(" | ");
  const timeRead =
    timeContextSnapshot.isPersistent
      ? `Persistent ${timeContextSnapshot.trendDirection} across periods`
      : `Mixed across periods`;
  const categoryRead =
    categoryContextSnapshot.gapToCategory !== null
      ? `${categoryContextSnapshot.status === "lagging" ? "Lagging" : categoryContextSnapshot.status === "leading" ? "Leading" : "In line"} category by ${formatMetricValue(Math.abs(categoryContextSnapshot.gapToCategory), "percent")}`
      : "Category gap unavailable";
  const competitorRead =
    competitorContextSnapshot
      ? `Rank #${competitorContextSnapshot.rankByValue}${competitorContextSnapshot.rankByPctChange ? `, #${competitorContextSnapshot.rankByPctChange} on %` : ""} vs peers`
      : "Competitor rank unavailable";
  const answerCopy = familyAwareCopy(selectedBranchFamily?.id ?? null);
  const tone = familyTone(selectedBranchFamily?.id ?? null);

  return (
    <main className="min-h-screen px-3 py-4 md:px-4 md:py-4">
      <div className="mx-auto flex max-w-[1760px] gap-4">
        <FilterRail />

        <div className="min-w-0 flex-1 space-y-4">
          <Card className="overflow-hidden">
            <div className="grid gap-4 bg-[linear-gradient(140deg,rgba(255,255,255,0.82),rgba(240,231,214,0.94))] px-5 py-4 xl:grid-cols-[minmax(0,1fr)_420px]">
              <div className="space-y-3">
                <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">
                  Tracex workspace
                </p>
                <div className="flex flex-wrap items-end gap-3">
                  <h1 className="text-[2rem] font-semibold tracking-tight">
                    {rootMetric?.label ?? "Metric"}
                  </h1>
                  <span className="rounded-full border border-[color:var(--border)] bg-white/85 px-3 py-1 text-xs text-[color:var(--muted-foreground)]">
                    {template?.label ?? "Template"}
                  </span>
                </div>
                <p className="max-w-3xl text-sm leading-6 text-[color:var(--muted-foreground)]">
                  Filter the business context, choose the question, then use the canvas and drill table to move from
                  explanation to proof.
                </p>
                {activeFilterSummary ? (
                  <p className="text-xs text-[color:var(--muted-foreground)]">Context: {activeFilterSummary}</p>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Card className="p-3">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Current</p>
                  <p className="mt-2 text-xl font-semibold">{formatNodeValue(derivedTree.root.value, derivedTree.root.unit)}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Year ago</p>
                  <p className="mt-2 text-xl font-semibold">{formatNodeValue(compareValue, "$")}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Rows</p>
                  <p className="mt-2 text-xl font-semibold">{filteredRows.length}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Lead branch</p>
                  <p className="mt-2 truncate text-lg font-semibold">{answerSummary.leadBranch?.label ?? "No branch"}</p>
                </Card>
              </div>
            </div>
          </Card>

          <SemanticControlBar />

          <Card className="overflow-hidden">
            <div className={`border-b border-[color:var(--border)] px-5 py-3 ${tone.shell}`}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">Answer strip</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold">Fast read on {answerSummary.nodeLabel}</h2>
                    {selectedBranchFamily ? (
                      <span className={`rounded-full border px-3 py-1 text-[11px] font-medium ${tone.badge}`}>
                        {selectedBranchFamily.label}
                      </span>
                    ) : null}
                  </div>
                </div>
                <p className="max-w-2xl text-sm text-[color:var(--muted-foreground)]">
                  {answerSummary.leadBranch
                    ? answerCopy.summary(answerSummary.leadBranch.label, timeRead, categoryRead, competitorRead)
                    : "Use the current filters and question preset to generate a branch summary."}
                </p>
              </div>
            </div>
            <div className="grid gap-3 px-5 py-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
              <Card className={`p-3 ${tone.card}`}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted-foreground)]">{answerCopy.leadLabel}</p>
                <p className={`mt-1 truncate text-base font-semibold ${tone.accent}`}>{answerSummary.leadBranch?.label ?? "No branch"}</p>
                <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">
                  {answerSummary.leadBranch
                    ? `${formatMetricValue(answerSummary.leadBranch.value, selectedMetricDefinition?.format ?? rootMetric?.format ?? "currency")} | ${formatMetricValue(answerSummary.leadBranch.shareOfAbsRoot, "percent")}`
                    : "No branch data"}
                </p>
              </Card>
              <Card className={`p-3 ${tone.card}`}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted-foreground)]">{answerCopy.secondaryLabel}</p>
                <p className={`mt-1 truncate text-base font-semibold ${tone.accent}`}>{answerSummary.secondaryBranch?.label ?? "No branch"}</p>
                <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">
                  {answerSummary.secondaryBranch
                    ? `${formatMetricValue(answerSummary.secondaryBranch.value, selectedMetricDefinition?.format ?? rootMetric?.format ?? "currency")} | ${formatMetricValue(answerSummary.secondaryBranch.shareOfAbsRoot, "percent")}`
                    : "No branch data"}
                </p>
              </Card>
              <Card className={`p-3 ${tone.card}`}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted-foreground)]">{answerCopy.topBrandLabel}</p>
                <p className={`mt-1 truncate text-base font-semibold ${tone.accent}`}>{answerSummary.topBrand?.label ?? "No brand"}</p>
                <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">
                  {answerSummary.topBrand ? formatMetricValue(answerSummary.topBrand.value, selectedMetricDefinition?.format ?? rootMetric?.format ?? "currency") : "No brand data"}
                </p>
              </Card>
              <Card className={`p-3 ${tone.card}`}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted-foreground)]">{answerCopy.topItemLabel}</p>
                <p className={`mt-1 truncate font-mono text-sm font-semibold ${tone.accent}`}>{compactItemLabel(answerSummary.topItem?.label)}</p>
                <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">
                  {answerSummary.topItem ? formatMetricValue(answerSummary.topItem.value, selectedMetricDefinition?.format ?? rootMetric?.format ?? "currency") : "No item data"}
                </p>
              </Card>
              <Card className={`p-3 ${tone.card}`}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted-foreground)]">{answerCopy.positiveItemLabel}</p>
                <p className={`mt-1 truncate font-mono text-sm font-semibold ${tone.accent}`}>{compactItemLabel(answerSummary.topPositiveItem?.label)}</p>
                <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">
                  {answerSummary.topPositiveItem ? formatMetricValue(answerSummary.topPositiveItem.value, selectedMetricDefinition?.format ?? rootMetric?.format ?? "currency") : "No positive signal"}
                </p>
              </Card>
              <Card className={`p-3 ${tone.card}`}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted-foreground)]">{answerCopy.negativeItemLabel}</p>
                <p className={`mt-1 truncate font-mono text-sm font-semibold ${tone.accent}`}>{compactItemLabel(answerSummary.topNegativeItem?.label)}</p>
                <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">
                  {answerSummary.topNegativeItem ? formatMetricValue(answerSummary.topNegativeItem.value, selectedMetricDefinition?.format ?? rootMetric?.format ?? "currency") : "No negative signal"}
                </p>
              </Card>
              <Card className={`p-3 ${tone.card}`}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted-foreground)]">Period read</p>
                <p className={`mt-1 truncate text-base font-semibold capitalize ${tone.accent}`}>{timeContextSnapshot.trendDirection}</p>
                <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">
                  {formatMetricValue(timeContextSnapshot.persistenceScore, "percent")} persistence
                </p>
              </Card>
              <Card className={`p-3 ${tone.card}`}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted-foreground)]">Category gap</p>
                <p className={`mt-1 truncate text-base font-semibold capitalize ${tone.accent}`}>
                  {categoryContextSnapshot.status.replace("_", " ")}
                </p>
                <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">
                  {categoryContextSnapshot.gapToCategory !== null
                    ? formatMetricValue(categoryContextSnapshot.gapToCategory, "percent")
                    : "n/a"}
                </p>
              </Card>
              <Card className={`p-3 ${tone.card}`}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--muted-foreground)]">Competitor rank</p>
                <p className={`mt-1 truncate text-base font-semibold capitalize ${tone.accent}`}>
                  {competitorContextSnapshot ? `#${competitorContextSnapshot.rankByValue}` : "n/a"}
                </p>
                <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">
                  {competitorContextSnapshot?.rankByPctChange
                    ? `#${competitorContextSnapshot.rankByPctChange} on % change`
                    : "Percent rank unavailable"}
                </p>
              </Card>
            </div>
          </Card>

          <DecompositionWorkspace
            treeId={activeTreeId}
            compareTreeId={compareTree?.id}
            workspaceTitle={`${rootMetric?.label ?? derivedTree.name} | ${template?.label ?? "Workspace"}`}
            workspaceSubtitle={template?.description}
            treeData={derivedTree}
            allRows={sampleDataRows}
            activeFilters={filters}
            availablePeriods={sampleDataFilterOptions.periods}
            sourceRows={filteredRows}
            benchmarkRows={benchmarkRows}
            readOnly
          />
        </div>
      </div>
    </main>
  );
}
