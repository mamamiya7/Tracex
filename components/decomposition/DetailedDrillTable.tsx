"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { aggregateDrillRowsByDimension, DrillMetricValue, DrillRow } from "@/lib/analytics";
import { formatMetricValue } from "@/lib/calculations";

const dimensionLabels: Record<string, string> = {
  Markets: "Market",
  Periods: "Period",
  GM_MANUF: "Manufacturer",
  GM_FRANCHISE: "Franchise",
  GM_BRAND: "Brand",
  GM_SUB_BRAND: "Sub-brand",
  GM_SIZE: "Size",
  NDE: "NDE",
  ITEM_CODE: "Item",
};

export const drillViewOptions = [
  { value: "rows", label: "Rows" },
  { value: "GM_FRANCHISE", label: "Franchise" },
  { value: "GM_BRAND", label: "Brand" },
  { value: "GM_SUB_BRAND", label: "Sub-brand" },
  { value: "GM_SIZE", label: "Size" },
  { value: "ITEM_CODE", label: "Item" },
] as const;

export type DrillViewMode = (typeof drillViewOptions)[number]["value"];
type SortKey = `dimension:${string}` | `anchor:${string}` | "metric";
export type DrillPanelMode = "summary" | "detailed";
type TableRow = {
  id: string;
  dimensions: Record<string, string>;
  metric: DrillMetricValue;
  anchors: DrillMetricValue[];
};

const aggregateMetricValues = (values: number[], format: DrillMetricValue["format"]) => {
  if (format === "percent" || format === "ratio") {
    return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  return values.reduce((sum, value) => sum + value, 0);
};

const csvEscape = (value: string) => `"${value.replaceAll('"', '""')}"`;

const shortenCode = (value: string) => (value.length > 14 ? `${value.slice(0, 8)}...${value.slice(-4)}` : value);

const SummaryCard = ({
  label,
  value,
  meta,
  mono = false,
}: {
  label: string;
  value: string;
  meta: string;
  mono?: boolean;
}) => (
  <div className="rounded-[18px] border border-[color:var(--border)] bg-white/82 px-4 py-3">
    <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">{label}</p>
    <p className={`mt-2 truncate text-base font-semibold ${mono ? "font-mono text-sm" : ""}`}>{value}</p>
    <p className="mt-1 text-xs text-[color:var(--muted-foreground)]">{meta}</p>
  </div>
);

export function DetailedDrillTable({
  nodeLabel,
  metricLabel,
  metricFormula,
  rows,
  totalRows,
  preferredViewMode,
  onViewModeChange,
  preferredPanelMode,
  onPanelModeChange,
}: {
  nodeLabel: string;
  metricLabel: string;
  metricFormula?: string;
  rows: DrillRow[];
  totalRows: number;
  preferredViewMode?: DrillViewMode;
  onViewModeChange?: (mode: DrillViewMode) => void;
  preferredPanelMode?: DrillPanelMode;
  onPanelModeChange?: (mode: DrillPanelMode) => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<DrillViewMode>(preferredViewMode ?? "rows");
  const [sortKey, setSortKey] = useState<SortKey>("metric");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [panelMode, setPanelMode] = useState<DrillPanelMode>(preferredPanelMode ?? "summary");
  const activeViewMode = preferredViewMode ?? viewMode;
  const activePanelMode = preferredPanelMode ?? panelMode;

  const handleViewModeChange = (mode: DrillViewMode) => {
    setViewMode(mode);
    onViewModeChange?.(mode);
  };

  const handlePanelModeChange = (mode: DrillPanelMode) => {
    setPanelMode(mode);
    onPanelModeChange?.(mode);
  };

  const groupedRows = useMemo<TableRow[]>(() => {
    if (activeViewMode === "rows") {
      return rows;
    }

    const groups = new Map<string, TableRow>();

    for (const row of rows) {
      const dimensionValue = row.dimensions[activeViewMode] ?? "n/a";
      const existing = groups.get(dimensionValue);

      if (!existing) {
        groups.set(dimensionValue, {
          id: `${activeViewMode}-${dimensionValue}`,
          dimensions: {
            [activeViewMode]: dimensionValue,
          },
          metric: {
            ...row.metric,
          },
          anchors: row.anchors.map((anchor) => ({ ...anchor })),
        });
        continue;
      }

      existing.metric.value = aggregateMetricValues([existing.metric.value, row.metric.value], existing.metric.format);
      existing.anchors = existing.anchors.map((anchor, index) => ({
        ...anchor,
        value: aggregateMetricValues([anchor.value, row.anchors[index]?.value ?? 0], anchor.format),
      }));
    }

    return Array.from(groups.values());
  }, [activeViewMode, rows]);

  const filteredRows = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    if (!normalized) {
      return groupedRows;
    }

    return groupedRows.filter((row) =>
      Object.values(row.dimensions).some((value) => value.toLowerCase().includes(normalized)),
    );
  }, [groupedRows, searchQuery]);

  const sortedRows = useMemo(() => {
    const nextRows = [...filteredRows];
    nextRows.sort((left, right) => {
      let leftValue: string | number = 0;
      let rightValue: string | number = 0;

      if (sortKey === "metric") {
        leftValue = left.metric.value;
        rightValue = right.metric.value;
      } else if (sortKey.startsWith("dimension:")) {
        const dimensionKey = sortKey.replace("dimension:", "");
        leftValue = left.dimensions[dimensionKey] ?? "";
        rightValue = right.dimensions[dimensionKey] ?? "";
      } else if (sortKey.startsWith("anchor:")) {
        const anchorId = sortKey.replace("anchor:", "");
        leftValue = left.anchors.find((anchor) => anchor.metricId === anchorId)?.value ?? 0;
        rightValue = right.anchors.find((anchor) => anchor.metricId === anchorId)?.value ?? 0;
      }

      const comparison =
        typeof leftValue === "string" && typeof rightValue === "string"
          ? leftValue.localeCompare(rightValue)
          : Number(leftValue) - Number(rightValue);

      return sortDirection === "asc" ? comparison : -comparison;
    });
    return nextRows;
  }, [filteredRows, sortDirection, sortKey]);

  const firstRow = sortedRows[0] ?? groupedRows[0];
  const dimensionKeys = firstRow ? Object.keys(firstRow.dimensions) : [];
  const anchorColumns = firstRow?.anchors ?? [];
  const topBrand = useMemo(() => aggregateDrillRowsByDimension(rows, "GM_BRAND", 3), [rows]);
  const topItem = useMemo(() => aggregateDrillRowsByDimension(rows, "ITEM_CODE", 3), [rows]);
  const topPositiveRow = useMemo(
    () => rows.filter((row) => row.metric.value > 0).sort((left, right) => right.metric.value - left.metric.value)[0] ?? null,
    [rows],
  );
  const topNegativeRow = useMemo(
    () => rows.filter((row) => row.metric.value < 0).sort((left, right) => left.metric.value - right.metric.value)[0] ?? null,
    [rows],
  );

  const setSort = (nextKey: SortKey) => {
    if (sortKey === nextKey) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }

    setSortKey(nextKey);
    setSortDirection(nextKey.startsWith("dimension:") ? "asc" : "desc");
  };

  const exportCsv = () => {
    const headers = [
      ...dimensionKeys.map((key) => dimensionLabels[key] ?? key),
      metricLabel,
      ...anchorColumns.map((anchor) => anchor.label),
    ];

    const lines = [
      headers.map(csvEscape).join(","),
      ...sortedRows.map((row) =>
        [
          ...dimensionKeys.map((key) => row.dimensions[key] ?? ""),
          formatMetricValue(row.metric.value, row.metric.format),
          ...row.anchors.map((anchor) => formatMetricValue(anchor.value, anchor.format)),
        ]
          .map(csvEscape)
          .join(","),
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${nodeLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-drill.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-[color:var(--border)] bg-[linear-gradient(140deg,rgba(255,255,255,0.88),rgba(243,234,218,0.92))] px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">Detailed drill</p>
            <h3 className="mt-1 truncate text-[1.9rem] font-semibold">{nodeLabel}</h3>
            <p className="mt-2 max-w-3xl text-sm text-[color:var(--muted-foreground)]">
              Start with the summary for the fastest answer, then switch to the detailed table when you need proof.
            </p>
            {metricFormula ? (
              <p className="mt-1 text-[11px] text-[color:var(--muted-foreground)]">Formula: {metricFormula}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <div className="rounded-full border border-[color:var(--border)] bg-white/88 px-3 py-1.5 text-[color:var(--muted-foreground)]">
              Showing <span className="font-semibold text-[color:var(--foreground)]">{sortedRows.length}</span> results
            </div>
            <div className="rounded-full border border-[color:var(--border)] bg-white/88 px-3 py-1.5 text-[color:var(--muted-foreground)]">
              Filtered scope <span className="font-semibold text-[color:var(--foreground)]">{totalRows}</span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[color:var(--border)] bg-white/88 p-1">
            {(["summary", "detailed"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => handlePanelModeChange(mode)}
                className={`rounded-full px-4 py-1.5 text-sm ${
                  activePanelMode === mode ? "bg-[#17112b] text-white" : "text-[color:var(--muted-foreground)]"
                }`}
              >
                {mode === "summary" ? "Summary" : "Detailed"}
              </button>
            ))}
          </div>

          <Input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search market, brand, item, or visible dimension"
            className="h-10 max-w-[450px] rounded-xl bg-white/90"
          />

          <label className="flex items-center gap-2 text-sm text-[color:var(--muted-foreground)]">
            <span>View by</span>
            <select
              value={activeViewMode}
              onChange={(event) => handleViewModeChange(event.target.value as DrillViewMode)}
              className="h-10 rounded-xl border border-[color:var(--border)] bg-white/90 px-3 text-sm text-[color:var(--foreground)] outline-none"
            >
              {drillViewOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <Button size="sm" variant="secondary" className="h-10 rounded-full px-4" onClick={exportCsv} disabled={sortedRows.length === 0}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {sortedRows.length === 0 ? (
        <div className="px-5 py-8 text-sm text-[color:var(--muted-foreground)]">
          No detailed rows are available for the current node and filter scope.
        </div>
      ) : activePanelMode === "summary" ? (
        <div className="space-y-4 p-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Largest positive row"
              value={topPositiveRow ? shortenCode(topPositiveRow.dimensions.ITEM_CODE ?? "n/a") : "No positive row"}
              meta={
                topPositiveRow
                  ? formatMetricValue(topPositiveRow.metric.value, topPositiveRow.metric.format)
                  : "Nothing in the current slice is positive"
              }
              mono
            />
            <SummaryCard
              label="Largest negative row"
              value={topNegativeRow ? shortenCode(topNegativeRow.dimensions.ITEM_CODE ?? "n/a") : "No negative row"}
              meta={
                topNegativeRow
                  ? formatMetricValue(topNegativeRow.metric.value, topNegativeRow.metric.format)
                  : "Nothing in the current slice is negative"
              }
              mono
            />
            <SummaryCard
              label="Top brand"
              value={topBrand[0]?.label ?? "No brand"}
              meta={topBrand[0] ? formatMetricValue(topBrand[0].value, rows[0]?.metric.format ?? "number") : "No brand data"}
            />
            <SummaryCard
              label="Top item"
              value={topItem[0] ? shortenCode(topItem[0].label) : "No item"}
              meta={topItem[0] ? formatMetricValue(topItem[0].value, rows[0]?.metric.format ?? "number") : "No item data"}
              mono
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <div className="rounded-[18px] border border-[color:var(--border)] bg-white/82 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Top brands</p>
                  <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">Fastest route to the biggest branded answer.</p>
                </div>
                <Button size="sm" variant="ghost" className="h-8 rounded-full px-3" onClick={() => handleViewModeChange("GM_BRAND")}>
                  Brand rollup
                </Button>
              </div>
              <div className="mt-3 space-y-2">
                {topBrand.map((entry) => (
                  <div key={entry.label} className="flex items-center justify-between gap-3 rounded-xl bg-white/72 px-3 py-2 text-sm">
                    <span className="truncate">{entry.label}</span>
                    <span className="shrink-0 font-medium">{formatMetricValue(entry.value, rows[0]?.metric.format ?? "number")}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[18px] border border-[color:var(--border)] bg-white/82 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Top items</p>
                  <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">Use this when the answer is likely hiding at SKU level.</p>
                </div>
                <Button size="sm" variant="ghost" className="h-8 rounded-full px-3" onClick={() => handleViewModeChange("ITEM_CODE")}>
                  Item rollup
                </Button>
              </div>
              <div className="mt-3 space-y-2">
                {topItem.map((entry) => (
                  <div key={entry.label} className="flex items-center justify-between gap-3 rounded-xl bg-white/72 px-3 py-2 text-sm">
                    <span className="truncate font-mono">{shortenCode(entry.label)}</span>
                    <span className="shrink-0 font-medium">{formatMetricValue(entry.value, rows[0]?.metric.format ?? "number")}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-auto">
          <table className="min-w-full border-separate border-spacing-0 text-sm">
            <thead className="sticky top-0 z-10 bg-[color:var(--card)]">
              <tr>
                {dimensionKeys.map((key) => (
                  <th
                    key={key}
                    className="border-b border-[color:var(--border)] px-3 py-3 text-left text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]"
                  >
                    <button type="button" className="inline-flex items-center gap-1" onClick={() => setSort(`dimension:${key}`)}>
                      {dimensionLabels[key] ?? key}
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                ))}
                <th className="border-b border-[color:var(--border)] px-3 py-3 text-right text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">
                  <button type="button" className="ml-auto inline-flex items-center gap-1" onClick={() => setSort("metric")}>
                    {metricLabel}
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </button>
                </th>
                {anchorColumns.map((anchor) => (
                  <th
                    key={anchor.metricId}
                    className="border-b border-[color:var(--border)] px-3 py-3 text-right text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]"
                  >
                    <button
                      type="button"
                      className="ml-auto inline-flex items-center gap-1"
                      onClick={() => setSort(`anchor:${anchor.metricId}`)}
                    >
                      {anchor.label}
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((row) => (
                <tr key={row.id} className="odd:bg-[rgba(255,252,247,0.72)]">
                  {dimensionKeys.map((key) => (
                    <td key={`${row.id}-${key}`} className="border-b border-[color:var(--border)] px-3 py-2.5 whitespace-nowrap">
                      <span className={key === "ITEM_CODE" ? "font-mono text-xs" : ""}>
                        {key === "ITEM_CODE" ? shortenCode(row.dimensions[key]) : row.dimensions[key]}
                      </span>
                    </td>
                  ))}
                  <td className="border-b border-[color:var(--border)] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    {formatMetricValue(row.metric.value, row.metric.format)}
                  </td>
                  {row.anchors.map((anchor) => (
                    <td
                      key={`${row.id}-${anchor.metricId}`}
                      className="border-b border-[color:var(--border)] px-3 py-2.5 text-right whitespace-nowrap"
                    >
                      {formatMetricValue(anchor.value, anchor.format)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
