"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  CopyPlus,
  Focus,
  GitBranch,
  Plus,
  Search,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  DetailedDrillTable,
  DrillPanelMode,
  DrillViewMode,
} from "@/components/decomposition/DetailedDrillTable";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getGuidedActionsForMetric } from "@/lib/analysis-guidance";
import {
  aggregateDrillRowsByDimension,
  filterRows,
  getMetricAvailability,
  getNodeComparisonSignals,
  getNodeDrillRows,
  getNodeMetricSummary,
} from "@/lib/analytics";
import { getBranchFamilyForMetric } from "@/lib/branch-family-registry";
import { findNode, formatMetricValue, formatNodeValue } from "@/lib/calculations";
import {
  buildCategoryContextSnapshot,
  buildCompetitorContextSnapshot,
  buildTimeContextSnapshot,
} from "@/lib/context-snapshots";
import { getMetricDefinition } from "@/lib/metrics";
import { FactRow } from "@/lib/sample-data";
import { ContextFamily } from "@/lib/semantic-types";
import { DecompositionNode, DecompositionTree, NodeType } from "@/lib/types";
import { useDecompositionStore } from "@/store/useDecompositionStore";

type PositionedNode = {
  id: string;
  node: DecompositionNode;
  parentId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
};

type ContextMenuState = {
  x: number;
  y: number;
  nodeId: string;
} | null;

type BranchHelperTile = {
  id: string;
  label: string;
  description: string;
  meta: string;
  nodeId: string;
  tone: "primary" | "secondary";
};

type DrillHelperTile = {
  id: string;
  label: string;
  description: string;
  meta: string;
  viewMode: DrillViewMode;
};

type ContextHelperTile = {
  id: string;
  label: string;
  description: string;
  meta: string;
  family?: ContextFamily | "selected_node";
  tone?: "context" | "selected";
};

const metricClassLabel = (metricClass: unknown) =>
  metricClass === "level" ? "Level metric" : "Change driver";

const NODE_WIDTH = 236;
const NODE_HEIGHT = 172;
const HORIZONTAL_GAP = 24;
const VERTICAL_GAP = 84;
const CANVAS_PADDING_X = 72;
const CANVAS_PADDING_Y = 56;

const childTypeFor = (type: NodeType): NodeType => {
  if (type === "root") return "base";
  if (type === "base" || type === "incremental") return "driver";
  return "subdriver";
};

const siblingTypeFor = (type: NodeType): NodeType => {
  if (type === "root") return "base";
  return type;
};

const paletteFor = (type: NodeType) => {
  if (type === "root") {
    return {
      border: "#2563eb",
      badge: "bg-blue-50 text-blue-700",
      shadow: "shadow-[0_16px_36px_rgba(37,99,235,0.10)]",
    };
  }

  if (type === "base") {
    return {
      border: "#0f766e",
      badge: "bg-teal-50 text-teal-700",
      shadow: "shadow-[0_14px_30px_rgba(15,118,110,0.08)]",
    };
  }

  if (type === "incremental") {
    return {
      border: "#c2410c",
      badge: "bg-orange-50 text-orange-700",
      shadow: "shadow-[0_14px_30px_rgba(194,65,12,0.10)]",
    };
  }

  return {
    border: "#7c2d12",
    badge: "bg-stone-100 text-stone-700",
    shadow: "shadow-[0_12px_26px_rgba(28,25,23,0.08)]",
  };
};

const countVisibleLeaves = (node: DecompositionNode, collapsed: Set<string>): number => {
  if (node.children.length === 0 || collapsed.has(node.id)) return 1;
  return node.children.reduce((sum, child) => sum + countVisibleLeaves(child, collapsed), 0);
};

const getVisibleDepth = (node: DecompositionNode, collapsed: Set<string>): number => {
  if (node.children.length === 0 || collapsed.has(node.id)) return 0;
  return 1 + Math.max(...node.children.map((child) => getVisibleDepth(child, collapsed)));
};

const buildLayout = (root: DecompositionNode, collapsed: Set<string>) => {
  const nodes: PositionedNode[] = [];

  const walk = (
    node: DecompositionNode,
    depth: number,
    slotStart: number,
    parentId?: string,
  ): { slots: number; centerX: number } => {
    const leafSlots = countVisibleLeaves(node, collapsed);
    const centers = Array.from({ length: leafSlots }, (_, index) =>
      CANVAS_PADDING_X + (slotStart + index) * (NODE_WIDTH + HORIZONTAL_GAP) + NODE_WIDTH / 2,
    );
    const centerX = (centers[0] + centers[centers.length - 1]) / 2;
    const x = centerX - NODE_WIDTH / 2;
    const y = CANVAS_PADDING_Y + depth * (NODE_HEIGHT + VERTICAL_GAP);

    nodes.push({
      id: node.id,
      node,
      parentId,
      x,
      y,
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      depth,
    });

    if (node.children.length === 0 || collapsed.has(node.id)) {
      return { slots: leafSlots, centerX };
    }

    let offset = slotStart;
    for (const child of node.children) {
      const childResult = walk(child, depth + 1, offset, node.id);
      offset += childResult.slots;
    }

    return { slots: leafSlots, centerX };
  };

  walk(root, 0, 0);

  const leafCount = countVisibleLeaves(root, collapsed);
  const depth = getVisibleDepth(root, collapsed);

  return {
    nodes,
    width: CANVAS_PADDING_X * 2 + leafCount * NODE_WIDTH + Math.max(0, leafCount - 1) * HORIZONTAL_GAP,
    height: CANVAS_PADDING_Y * 2 + (depth + 1) * NODE_HEIGHT + depth * VERTICAL_GAP,
  };
};

function ContextMenu({
  x,
  y,
  readOnly,
  onClose,
  onExpand,
  onCollapse,
  onAddChild,
  onAddSibling,
  onDelete,
  onFocus,
}: {
  x: number;
  y: number;
  readOnly: boolean;
  onClose: () => void;
  onExpand: () => void;
  onCollapse: () => void;
  onAddChild: () => void;
  onAddSibling: () => void;
  onDelete: () => void;
  onFocus: () => void;
}) {
  return (
    <>
      <button type="button" className="fixed inset-0 z-30 cursor-default" onClick={onClose} aria-label="Close menu" />
      <div
        className="fixed z-40 min-w-48 rounded-[18px] border border-[color:var(--border)] bg-white/96 p-2 shadow-[0_18px_36px_rgba(28,25,23,0.14)] backdrop-blur"
        style={{ left: x, top: y }}
      >
        <button type="button" onClick={onExpand} className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-black/5">Expand branch</button>
        <button type="button" onClick={onCollapse} className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-black/5">Collapse branch</button>
        <button type="button" onClick={onAddChild} disabled={readOnly} className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-black/5 disabled:opacity-40">Add child</button>
        <button type="button" onClick={onAddSibling} disabled={readOnly} className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-black/5 disabled:opacity-40">Add sibling</button>
        <button type="button" onClick={onFocus} className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-black/5">Focus here</button>
        <button type="button" onClick={onDelete} disabled={readOnly} className="w-full rounded-xl px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 disabled:opacity-40">Delete node</button>
      </div>
    </>
  );
}

function Inspector({
  selectedNode,
  selectedMetricLabel,
  metricAvailability,
  collapsed,
  readOnly,
  supportingMetrics,
  onToggleCollapsed,
}: {
  selectedNode: DecompositionNode | null;
  selectedMetricLabel?: string | null;
  metricAvailability?: ReturnType<typeof getMetricAvailability>;
  collapsed: boolean;
  readOnly: boolean;
  supportingMetrics: Array<{ metricId: string; label: string; value: number; format: string }>;
  onToggleCollapsed: () => void;
}) {
  if (!selectedNode) {
    return (
      <Card className="p-4">
        <p className="text-sm text-[color:var(--muted-foreground)]">Select a node to inspect its role in the story.</p>
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <div className="space-y-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">Node inspector</p>
          <h3 className="mt-2 text-[1.75rem] font-semibold leading-tight">{selectedNode.label}</h3>
          <p className="mt-2 text-sm text-[color:var(--muted-foreground)]">
            {readOnly
              ? "This node is derived from the current filtered data and template."
              : "Edit the selected node and adjust the branch structure."}
          </p>
        </div>

        <div className="rounded-[18px] border border-dashed border-[color:var(--border)] bg-white/72 p-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[color:var(--muted-foreground)]">Contribution</p>
              <p className="mt-1 text-3xl font-semibold">{formatNodeValue(selectedNode.value, selectedNode.unit)}</p>
            </div>
            <div className="rounded-full border border-[color:var(--border)] bg-white px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-[color:var(--muted-foreground)]">
              {selectedNode.type}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-sm text-[color:var(--muted-foreground)]">
            <div className="rounded-xl bg-white/70 px-3 py-2">
              <span>Children</span>
              <span className="float-right font-medium text-[color:var(--foreground)]">{selectedNode.children.length}</span>
            </div>
            <div className="rounded-xl bg-white/70 px-3 py-2">
              <span>Status</span>
              <span className="float-right font-medium text-[color:var(--foreground)]">{collapsed ? "Closed" : "Open"}</span>
            </div>
            <div className="rounded-xl bg-white/70 px-3 py-2">
              <span>Metric type</span>
              <span className="float-right font-medium text-[color:var(--foreground)]">
                {metricAvailability?.metricClass === "level" ? "Level" : "Change Driver"}
              </span>
            </div>
            <div className="rounded-xl bg-white/70 px-3 py-2">
              <span>Category context</span>
              <span className="float-right font-medium text-[color:var(--foreground)]">
                {metricAvailability?.benchmarkEligible ? "Available" : "Limited"}
              </span>
            </div>
          </div>
        </div>

        <Button variant="secondary" className="h-10 justify-start rounded-xl" onClick={onToggleCollapsed}>
          {collapsed ? <ChevronRight className="mr-2 h-4 w-4" /> : <ChevronDown className="mr-2 h-4 w-4" />}
          {collapsed ? "Open branch" : "Close branch"}
        </Button>

        {readOnly ? (
          <div className="rounded-[18px] border border-dashed border-[color:var(--border)] bg-white/72 px-4 py-3 text-sm text-[color:var(--muted-foreground)]">
            Editing is hidden in derived mode so the panel stays focused on explanation and proof.
          </div>
        ) : null}

        {metricAvailability ? (
          <div className="rounded-[18px] border border-dashed border-[color:var(--border)] bg-white/72 p-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[color:var(--muted-foreground)]">Metric availability</p>
            <p className="mt-2 text-sm text-[color:var(--muted-foreground)]">
              {selectedMetricLabel ?? selectedNode.label} is modeled as a{" "}
              <span className="font-medium text-[color:var(--foreground)]">
                {metricAvailability.metricClass === "level" ? "level metric" : "change driver"}
              </span>
              .
            </p>
            <p className="mt-2 text-sm text-[color:var(--muted-foreground)]">
              {metricAvailability.hasPctBasis
                ? "This node has a real TY/YA basis, so percent change can be shown."
                : "This node does not currently have a real TY/YA basis, so percent change stays hidden or n/a to avoid fake precision."}
            </p>
            {metricAvailability.missingFields.length > 0 ? (
              <div className="mt-3 rounded-xl bg-white/75 px-3 py-3">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Missing source columns</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {metricAvailability.missingFields.map((field) => (
                    <span
                      key={field}
                      className="rounded-full border border-[color:var(--border)] bg-stone-50 px-2.5 py-1 text-xs text-[color:var(--foreground)]"
                    >
                      {field}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {supportingMetrics.length > 0 ? (
          <div className="rounded-[18px] border border-dashed border-[color:var(--border)] bg-white/72 p-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[color:var(--muted-foreground)]">Driver facts</p>
            <div className="mt-3 space-y-2">
              {supportingMetrics.map((metric) => (
                <div key={metric.metricId} className="flex items-center justify-between gap-3 rounded-xl bg-white/72 px-3 py-2 text-sm">
                  <span className="truncate text-[color:var(--muted-foreground)]">{metric.label}</span>
                  <span className="shrink-0 font-medium text-[color:var(--foreground)]">
                    {formatMetricValue(metric.value, (metric.format as "currency" | "number" | "percent" | "ratio" | "text") ?? "number")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  );
}

function GuidedNextActions({ metricId }: { metricId: string | null }) {
  const { setRootMetric, setTemplate } = useDecompositionStore();
  const actions = getGuidedActionsForMetric(metricId);

  if (actions.length === 0) {
    return null;
  }

  return (
    <Card className="p-4">
      <div className="space-y-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">Next best step</p>
          <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">
            Use these when you already know the next question to ask.
          </p>
        </div>
        <div className="space-y-2">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={() => {
                setRootMetric(action.rootMetricId);
                setTemplate(action.templateId);
              }}
              className="w-full rounded-[16px] border border-[color:var(--border)] bg-white/80 px-3 py-3 text-left transition hover:bg-black/5"
            >
              <p className="text-sm font-semibold">{action.label}</p>
              <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">{action.description}</p>
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}

const contextStatusTone = (status: string) => {
  if (status === "lagging" || status === "losing" || status === "down") {
    return "border-red-100 bg-red-50/80 text-red-700";
  }

  if (status === "leading" || status === "gaining" || status === "up") {
    return "border-emerald-100 bg-emerald-50/80 text-emerald-700";
  }

  return "border-stone-200 bg-stone-50/80 text-stone-700";
};

const compactMetricFormat = (format?: string) =>
  format === "percent" || format === "ratio" || format === "number" ? (format as "percent" | "ratio" | "number") : "currency";

function ContextLensCard({
  activeFamily,
  timeSnapshot,
  categorySnapshot,
  competitorSnapshot,
  metricFormat,
}: {
  activeFamily: ContextFamily | null;
  timeSnapshot: ReturnType<typeof buildTimeContextSnapshot> | null;
  categorySnapshot: ReturnType<typeof buildCategoryContextSnapshot> | null;
  competitorSnapshot: ReturnType<typeof buildCompetitorContextSnapshot> | null;
  metricFormat?: string;
}) {
  if (!activeFamily) {
    return null;
  }

  const valueFormat = compactMetricFormat(metricFormat);
  const timePointValues = timeSnapshot?.points.map((point) => Math.abs(point.value)) ?? [];
  const maxTimePointValue = Math.max(...timePointValues, 0);

  return (
    <Card className="p-4">
      <div className="space-y-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">Context lens</p>
          <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">
            Use this to qualify whether the selected branch is persistent, category-linked, or competitive.
          </p>
        </div>

        {activeFamily === "time_context" && timeSnapshot ? (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl bg-white/72 px-3 py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[color:var(--muted-foreground)]">Trend</span>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${contextStatusTone(
                      timeSnapshot.trendDirection,
                    )}`}
                  >
                    {timeSnapshot.trendDirection}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-[color:var(--muted-foreground)]">Persistence</span>
                  <span className="font-medium">{formatMetricValue(timeSnapshot.persistenceScore, "percent")}</span>
                </div>
              </div>
              <div className="rounded-xl bg-white/72 px-3 py-3 text-sm">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Quick read</p>
                <p className="mt-2 leading-6 text-[color:var(--muted-foreground)]">
                  {timeSnapshot.isPersistent
                    ? "This branch is moving the same way across several periods, so it looks structural rather than one-off."
                    : "This branch is not yet consistent across periods, so treat it as emerging or noisy until persistence improves."}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white/72 px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Period strip</p>
              <div className="mt-3 grid gap-2">
                {timeSnapshot.points.map((point) => {
                  const widthPct = maxTimePointValue === 0 ? 8 : Math.max(8, (Math.abs(point.value) / maxTimePointValue) * 100);
                  const tone =
                    point.value > 0
                      ? "from-emerald-400 to-emerald-500"
                      : point.value < 0
                        ? "from-red-400 to-red-500"
                        : "from-stone-300 to-stone-400";

                  return (
                    <div key={point.periodKey} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                      <span className="text-[color:var(--muted-foreground)]">{point.label}</span>
                      <div className="h-2.5 overflow-hidden rounded-full bg-stone-100">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${tone}`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="whitespace-nowrap font-medium">
                        {formatMetricValue(point.value, valueFormat)}
                        {point.pctChange !== null ? ` | ${formatMetricValue(point.pctChange, "percent")}` : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {activeFamily === "category_context" && categorySnapshot ? (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-xl bg-white/72 px-3 py-3 text-sm">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Status</p>
                <div className="mt-2">
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${contextStatusTone(
                      categorySnapshot.status,
                    )}`}
                  >
                    {categorySnapshot.status.replace("_", " ")}
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-white/72 px-3 py-3 text-sm">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">You</p>
                <p className="mt-2 text-lg font-semibold">
                  {categorySnapshot.selectedPctChange !== null
                    ? formatMetricValue(categorySnapshot.selectedPctChange, "percent")
                    : "n/a"}
                </p>
              </div>
              <div className="rounded-xl bg-white/72 px-3 py-3 text-sm">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Category</p>
                <p className="mt-2 text-lg font-semibold">
                  {categorySnapshot.categoryPctChange !== null
                    ? formatMetricValue(categorySnapshot.categoryPctChange, "percent")
                    : "n/a"}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white/72 px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Gap to category</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {categorySnapshot.gapToCategory !== null
                      ? formatMetricValue(categorySnapshot.gapToCategory, "percent")
                      : "n/a"}
                  </p>
                </div>
                <div className="max-w-[180px] text-right text-sm text-[color:var(--muted-foreground)]">
                  {categorySnapshot.status === "lagging"
                    ? "This branch is underperforming category and may be a share issue."
                    : categorySnapshot.status === "leading"
                      ? "This branch is outpacing category and looks stronger than the market."
                      : "This branch is broadly in line with category behavior."}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {activeFamily === "competitor_context" && competitorSnapshot ? (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-xl bg-white/72 px-3 py-3 text-sm">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Status</p>
                <div className="mt-2">
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${contextStatusTone(
                      competitorSnapshot.status,
                    )}`}
                  >
                    {competitorSnapshot.status}
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-white/72 px-3 py-3 text-sm">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Value rank</p>
                <p className="mt-2 text-lg font-semibold">#{competitorSnapshot.rankByValue}</p>
              </div>
              <div className="rounded-xl bg-white/72 px-3 py-3 text-sm">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">% rank</p>
                <p className="mt-2 text-lg font-semibold">
                  {competitorSnapshot.rankByPctChange ? `#${competitorSnapshot.rankByPctChange}` : "n/a"}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white/72 px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted-foreground)]">Peer leaderboard</p>
                  <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">
                    Compare the selected business against peers in the same filtered scope.
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {competitorSnapshot.peers.map((peer) => {
                  const isSelected = peer.label === competitorSnapshot.selectedEntity;
                  const peerTone =
                    peer.pctChange !== null && peer.pctChange < 0
                      ? "text-red-700"
                      : peer.pctChange !== null && peer.pctChange > 0
                        ? "text-emerald-700"
                        : "text-[color:var(--foreground)]";

                  return (
                    <div
                      key={peer.label}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
                        isSelected
                          ? "border-blue-200 bg-blue-50/80"
                          : "border-[color:var(--border)] bg-white/72"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className={`truncate font-medium ${isSelected ? "text-blue-700" : ""}`}>{peer.label}</p>
                        <p className="mt-0.5 text-xs text-[color:var(--muted-foreground)]">
                          {isSelected ? "Selected business" : "Peer"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-medium">{formatMetricValue(peer.value, valueFormat)}</p>
                        <p className={`mt-0.5 text-xs ${peerTone}`}>
                          {peer.pctChange !== null ? formatMetricValue(peer.pctChange, "percent") : "n/a"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  );
}

function RootCauseTiles({
  contextTiles,
  branchTiles,
  drillTiles,
  onOpenBranch,
  onOpenDrill,
  onOpenContext,
}: {
  contextTiles: ContextHelperTile[];
  branchTiles: BranchHelperTile[];
  drillTiles: DrillHelperTile[];
  onOpenBranch: (nodeId: string) => void;
  onOpenDrill: (viewMode: DrillViewMode) => void;
  onOpenContext: (family: ContextFamily) => void;
}) {
  if (contextTiles.length === 0 && branchTiles.length === 0 && drillTiles.length === 0) {
    return null;
  }

  return (
    <div className="border-b border-[color:var(--border)] bg-[linear-gradient(180deg,rgba(255,255,255,0.78),rgba(250,244,235,0.94))] px-5 py-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">Canvas helper tiles</p>
          <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">
            Follow the strongest next branch first, then validate through Brand, Sub-brand, or SKU proof.
          </p>
        </div>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        {contextTiles.map((contextTile) =>
          contextTile.family && contextTile.family !== "selected_node" ? (
            <button
              key={contextTile.id}
              type="button"
              onClick={() => onOpenContext(contextTile.family as ContextFamily)}
              className="rounded-[18px] border border-violet-200 bg-violet-50/70 px-4 py-3 text-left transition hover:bg-violet-50"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-700">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{contextTile.label}</p>
                  <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">{contextTile.description}</p>
                  <p className="mt-2 text-xs text-[color:var(--muted-foreground)]">{contextTile.meta}</p>
                </div>
              </div>
            </button>
          ) : (
            <div
              key={contextTile.id}
              className="rounded-[18px] border border-violet-200 bg-violet-50/70 px-4 py-3"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-700">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{contextTile.label}</p>
                  <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">{contextTile.description}</p>
                  <p className="mt-2 text-xs text-[color:var(--muted-foreground)]">{contextTile.meta}</p>
                </div>
              </div>
            </div>
          ),
        )}

        {branchTiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => onOpenBranch(tile.nodeId)}
            className={`rounded-[18px] border px-4 py-3 text-left transition hover:bg-black/5 ${
              tile.tone === "primary"
                ? "border-blue-200 bg-blue-50/70"
                : "border-[color:var(--border)] bg-white/82"
            }`}
          >
            <div className="flex items-start gap-3">
              <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                tile.tone === "primary" ? "bg-blue-100 text-blue-700" : "bg-stone-100 text-stone-700"
              }`}>
                <GitBranch className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{tile.label}</p>
                <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">{tile.description}</p>
                <p className="mt-2 text-xs text-[color:var(--muted-foreground)]">{tile.meta}</p>
              </div>
            </div>
          </button>
        ))}

        {drillTiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => onOpenDrill(tile.viewMode)}
            className="rounded-[18px] border border-[color:var(--border)] bg-white/82 px-4 py-3 text-left transition hover:bg-black/5"
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <Search className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{tile.label}</p>
                <p className="mt-1 text-sm text-[color:var(--muted-foreground)]">{tile.description}</p>
                <p className="mt-2 text-xs text-[color:var(--muted-foreground)]">{tile.meta}</p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function DecompositionWorkspace({
  treeId,
  compareTreeId,
  workspaceTitle,
  workspaceSubtitle,
  treeData,
  allRows,
  activeFilters,
  availablePeriods,
  sourceRows,
  benchmarkRows,
  readOnly = false,
}: {
  treeId: string;
  compareTreeId?: string;
  workspaceTitle?: string;
  workspaceSubtitle?: string;
  treeData?: DecompositionTree;
  allRows?: FactRow[];
  activeFilters?: Record<string, string[]>;
  availablePeriods?: string[];
  sourceRows?: FactRow[];
  benchmarkRows?: FactRow[];
  readOnly?: boolean;
}) {
  const {
    trees,
    addChildNode,
    addSiblingNode,
    deleteNode,
    selectedDerivedNodeId,
    setSelectedDerivedNodeId,
  } = useDecompositionStore();
  const tree = treeData ?? trees.find((entry) => entry.id === treeId);
  const compareTree = readOnly ? undefined : trees.find((entry) => entry.id === compareTreeId);
  const viewportRef = useRef<HTMLDivElement>(null);
  const drillRef = useRef<HTMLDivElement>(null);
  const lastAutoFitKey = useRef<string>("");
  const [collapsedNodeIds, setCollapsedNodeIds] = useState<string[]>([]);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [drillViewMode, setDrillViewMode] = useState<DrillViewMode>("rows");
  const [drillPanelMode, setDrillPanelMode] = useState<DrillPanelMode>("summary");
  const [activeContextFamily, setActiveContextFamily] = useState<ContextFamily | null>(null);
  const dragState = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });
  const pendingTransformRef = useRef(transform);
  const panFrameRef = useRef<number | null>(null);

  const collapsedSet = useMemo(() => new Set(collapsedNodeIds), [collapsedNodeIds]);

  const effectiveSelectedNodeId = useMemo(() => {
    if (!tree) return null;
    if (!selectedDerivedNodeId) return tree.root.id;
    return findNode(tree.root, selectedDerivedNodeId) ? selectedDerivedNodeId : tree.root.id;
  }, [selectedDerivedNodeId, tree]);

  const selectedNode = useMemo(() => {
    if (!tree || !effectiveSelectedNodeId) return null;
    return findNode(tree.root, effectiveSelectedNodeId);
  }, [effectiveSelectedNodeId, tree]);

  const selectedMetricDefinition = useMemo(() => {
    const metricId = typeof selectedNode?.metadata?.metricId === "string" ? selectedNode.metadata.metricId : null;
    return metricId ? getMetricDefinition(metricId) : null;
  }, [selectedNode]);

  const selectedMetricId = typeof selectedNode?.metadata?.metricId === "string" ? selectedNode.metadata.metricId : null;
  const selectedBranchFamily = useMemo(
    () => (selectedMetricId ? getBranchFamilyForMetric(selectedMetricId) : null),
    [selectedMetricId],
  );
  const selectedMetricAvailability = useMemo(() => {
    if (!selectedMetricId || !sourceRows) return null;
    return getMetricAvailability(selectedMetricId, sourceRows);
  }, [selectedMetricId, sourceRows]);

  const supportingMetrics = useMemo(() => {
    if (!tree || !effectiveSelectedNodeId || !sourceRows) return [];
    return getNodeMetricSummary(tree, effectiveSelectedNodeId, sourceRows);
  }, [effectiveSelectedNodeId, sourceRows, tree]);

  const drillRows = useMemo(() => {
    if (!tree || !effectiveSelectedNodeId || !sourceRows) return [];
    return getNodeDrillRows(tree, effectiveSelectedNodeId, sourceRows);
  }, [effectiveSelectedNodeId, sourceRows, tree]);
  const comparisonSignals = useMemo(() => {
    if (!tree || !sourceRows || !benchmarkRows) return new Map<string, { pctChange: number | null; benchmarkPctChange: number | null }>();

    const nextMap = new Map<string, { pctChange: number | null; benchmarkPctChange: number | null }>();
    const walk = (node: DecompositionNode) => {
      nextMap.set(node.id, getNodeComparisonSignals(tree, node.id, sourceRows, benchmarkRows));
      node.children.forEach(walk);
    };
    walk(tree.root);
    return nextMap;
  }, [benchmarkRows, sourceRows, tree]);

  const timeContextSnapshot = useMemo(() => {
    if (!selectedMetricId || !allRows || !activeFilters || !availablePeriods || availablePeriods.length === 0) {
      return null;
    }

    return buildTimeContextSnapshot({
      metricId: selectedMetricId,
      allRows,
      filters: activeFilters,
      periods: availablePeriods,
    });
  }, [activeFilters, allRows, availablePeriods, selectedMetricId]);

  const categoryContextSnapshot = useMemo(() => {
    if (!selectedMetricId || !sourceRows || !benchmarkRows) {
      return null;
    }

    return buildCategoryContextSnapshot({
      metricId: selectedMetricId,
      selectedRows: sourceRows,
      categoryRows: benchmarkRows,
    });
  }, [benchmarkRows, selectedMetricId, sourceRows]);

  const competitorContextSnapshot = useMemo(() => {
    if (!selectedMetricId || !allRows || !activeFilters) {
      return null;
    }

    const hierarchyPriority = [
      { filterId: "gm_sub_brand", field: "GM_SUB_BRAND" as const },
      { filterId: "gm_brand", field: "GM_BRAND" as const },
      { filterId: "gm_manuf", field: "GM_MANUF" as const },
    ];
    const selectedHierarchy =
      hierarchyPriority.find(({ filterId }) => (activeFilters[filterId] ?? []).length > 0) ??
      hierarchyPriority[hierarchyPriority.length - 1];
    const selectedEntity = (activeFilters[selectedHierarchy.filterId] ?? [])[0];

    if (!selectedEntity) {
      return null;
    }

    return buildCompetitorContextSnapshot({
      metricId: selectedMetricId,
      rows: filterRows(allRows, {
        ...activeFilters,
        gm_manuf: selectedHierarchy.field === "GM_MANUF" ? [] : activeFilters.gm_manuf ?? [],
        gm_brand: selectedHierarchy.field === "GM_BRAND" ? [] : activeFilters.gm_brand ?? [],
        gm_sub_brand: selectedHierarchy.field === "GM_SUB_BRAND" ? [] : activeFilters.gm_sub_brand ?? [],
      }),
      competitorField: selectedHierarchy.field,
      selectedEntity,
    });
  }, [activeFilters, allRows, selectedMetricId]);

  const layout = useMemo(() => {
    if (!tree) return { nodes: [] as PositionedNode[], width: 1200, height: 720 };
    return buildLayout(tree.root, collapsedSet);
  }, [tree, collapsedSet]);

  const nodeMap = useMemo(() => new Map(layout.nodes.map((node) => [node.id, node])), [layout.nodes]);

  const highlightedNodeIds = useMemo(() => {
    const ids = new Set<string>();
    if (!effectiveSelectedNodeId) return ids;
    let current = nodeMap.get(effectiveSelectedNodeId);
    while (current) {
      ids.add(current.id);
      current = current.parentId ? nodeMap.get(current.parentId) : undefined;
    }
    return ids;
  }, [effectiveSelectedNodeId, nodeMap]);

  const parentContributionSignals = useMemo(() => {
    if (!tree) {
      return new Map<string, number | null>();
    }

    const nextMap = new Map<string, number | null>();
    const walk = (node: DecompositionNode) => {
      const denominator = node.children.reduce((sum, child) => sum + Math.abs(child.value), 0);
      node.children.forEach((child) => {
        nextMap.set(child.id, denominator === 0 ? null : child.value / denominator);
        walk(child);
      });
    };

    walk(tree.root);
    return nextMap;
  }, [tree]);

  const branchHelperTiles = useMemo<BranchHelperTile[]>(() => {
    if (!selectedNode || selectedNode.children.length === 0) {
      return [];
    }

    const totalVisibleMovement = selectedNode.children.reduce((sum, child) => sum + Math.abs(child.value), 0);
    const preferredMetricOrder = selectedBranchFamily?.childMetricIds ?? [];
    const rankedChildren = selectedNode.children
      .map((child) => {
        const signal = comparisonSignals.get(child.id);
        const metricClass = child.metadata?.metricClass === "level" ? "level" : "change_driver";
        const hasPctBasis = signal?.pctChange !== null && signal?.pctChange !== undefined;
        const shareOfMovement = totalVisibleMovement === 0 ? 0 : Math.abs(child.value) / totalVisibleMovement;
        const benchmarkGap =
          signal?.pctChange !== null &&
          signal?.pctChange !== undefined &&
          signal?.benchmarkPctChange !== null &&
          signal?.benchmarkPctChange !== undefined
            ? signal.pctChange - signal.benchmarkPctChange
            : 0;
        const preferredIndex = preferredMetricOrder.indexOf(String(child.metadata?.metricId ?? ""));
        const familyBoost = preferredIndex === -1 ? 0 : Math.max(0, 0.18 - preferredIndex * 0.03);
        const score =
          shareOfMovement * 0.52 +
          Math.abs(signal?.pctChange ?? 0) * 0.2 +
          Math.abs(benchmarkGap) * 0.1 +
          (metricClass === "level" ? 0.13 : 0) +
          (hasPctBasis ? 0.05 : 0) +
          familyBoost;

        return {
          child,
          score,
          metricClass,
          hasPctBasis,
          shareOfMovement,
          pctChange: signal?.pctChange ?? null,
          benchmarkPctChange: signal?.benchmarkPctChange ?? null,
          parentContribution: parentContributionSignals.get(child.id) ?? null,
        };
      })
      .sort((left, right) => right.score - left.score);

    const levelEntries = rankedChildren.filter((entry) => entry.metricClass === "level");
    const driverEntries = rankedChildren.filter((entry) => entry.metricClass === "change_driver");

    const chosenEntries: Array<(typeof rankedChildren)[number]> = [];
    if (levelEntries.length > 0) {
      chosenEntries.push(levelEntries[0]);
      const topDriver = driverEntries.find((entry) => entry.child.id !== levelEntries[0].child.id);
      if (topDriver) {
        chosenEntries.push(topDriver);
      } else {
        const nextOverall = rankedChildren.find((entry) => entry.child.id !== levelEntries[0].child.id);
        if (nextOverall) {
          chosenEntries.push(nextOverall);
        }
      }
    } else {
      chosenEntries.push(...rankedChildren.slice(0, 2));
    }

    return chosenEntries.slice(0, 2).map((entry, index) => {
      const primaryLevelPath = index === 0 && entry.metricClass === "level";
      const secondaryDriverPath = index === 1 && levelEntries.length > 0 && entry.metricClass === "change_driver";

      return {
        id: `branch-${entry.child.id}`,
        label: primaryLevelPath
          ? `Best drill path: ${entry.child.label}`
          : secondaryDriverPath
            ? `Best driver explanation: ${entry.child.label}`
            : index === 0
              ? `Most likely root cause: ${entry.child.label}`
              : `Secondary cause: ${entry.child.label}`,
        description: primaryLevelPath
          ? "Open this branch first. It has the strongest combination of impact and a real TY/YA basis for further drill."
          : secondaryDriverPath
            ? "Use this as the strongest explanatory driver once you have opened the main drill path."
            : index === 0
              ? "Open this branch first to follow the strongest likely explanation from the selected node."
              : "Use this when the first branch does not fully explain the movement.",
        meta: [
          entry.metricClass === "level" ? "Level metric" : "Change driver",
          formatNodeValue(entry.child.value, entry.child.unit),
          `Visible ${formatMetricValue(entry.shareOfMovement, "percent")}`,
          entry.parentContribution !== null ? `Parent ${formatMetricValue(entry.parentContribution, "percent")}` : null,
          entry.pctChange !== null ? `vs YA ${formatMetricValue(entry.pctChange, "percent")}` : "vs YA n/a",
          entry.benchmarkPctChange !== null ? `Cat ${formatMetricValue(entry.benchmarkPctChange, "percent")}` : "Cat n/a",
        ]
          .filter(Boolean)
          .join(" | "),
        nodeId: entry.child.id,
        tone: index === 0 ? "primary" : "secondary",
      };
    });
  }, [comparisonSignals, parentContributionSignals, selectedBranchFamily, selectedNode]);

  const selectedNodeContextTile = useMemo<ContextHelperTile | null>(() => {
    if (!selectedNode || !effectiveSelectedNodeId) {
      return null;
    }

    const signal = comparisonSignals.get(effectiveSelectedNodeId);
    const parentContribution = parentContributionSignals.get(effectiveSelectedNodeId) ?? null;

    return {
      id: "selected-node-context",
      label: `${selectedNode.label} context`,
      description: `${metricClassLabel(selectedNode.metadata?.metricClass)}. Use this as the scorecard for the selected node before opening the next branch or drill path.`,
      meta: [
        formatNodeValue(selectedNode.value, selectedNode.unit),
        signal?.pctChange !== null && signal?.pctChange !== undefined
          ? `vs YA ${formatMetricValue(signal.pctChange, "percent")}`
          : null,
        signal?.benchmarkPctChange !== null && signal?.benchmarkPctChange !== undefined
          ? `Cat ${formatMetricValue(signal.benchmarkPctChange, "percent")}`
          : null,
        parentContribution !== null ? `Parent ${formatMetricValue(parentContribution, "percent")}` : null,
      ]
        .filter(Boolean)
        .join(" | "),
      family: "selected_node",
      tone: "selected",
    };
  }, [comparisonSignals, effectiveSelectedNodeId, parentContributionSignals, selectedNode]);

  const contextActionTiles = useMemo<ContextHelperTile[]>(() => {
    if (!selectedNode || !selectedMetricId) {
      return [];
    }
    const isNegative = selectedNode.value < 0;
    const categoryGap = categoryContextSnapshot?.gapToCategory ?? null;
    const shouldShowCategory = categoryContextSnapshot && (isNegative || categoryGap === null || Math.abs(categoryGap) >= 0.015);
    const shouldShowTime =
      timeContextSnapshot &&
      (isNegative || timeContextSnapshot.isPersistent || timeContextSnapshot.trendDirection === "mixed");
    const shouldShowCompetitor =
      competitorContextSnapshot &&
      (isNegative ||
        competitorContextSnapshot.status === "losing" ||
        categoryContextSnapshot?.status === "lagging");

    const tiles: ContextHelperTile[] = [];

    if (shouldShowTime && timeContextSnapshot) {
      const recentPoints = timeContextSnapshot.points
        .slice(0, 3)
        .map((point) => `${point.label} ${formatMetricValue(point.value, selectedNode.unit === "$" ? "currency" : "number")}`);
      tiles.push({
        id: "time-context",
        family: "time_context",
        tone: "context",
        label: "Check period persistence",
        description: timeContextSnapshot.isPersistent
          ? "This branch is moving the same way across multiple periods. Use this to confirm whether the issue is persistent."
          : "Use this to test whether the selected issue is short-term noise or a repeated pattern.",
        meta: [...recentPoints, `Trend ${timeContextSnapshot.trendDirection}`, `Persistence ${formatMetricValue(timeContextSnapshot.persistenceScore, "percent")}`]
          .filter(Boolean)
          .join(" | "),
      });
    }

    if (shouldShowCategory && categoryContextSnapshot) {
      tiles.push({
        id: "category-context",
        family: "category_context",
        tone: "context",
        label: "Check category context",
        description:
          categoryContextSnapshot.status === "lagging"
            ? "This branch is lagging the category. Use this to separate market headwind from share loss."
            : "Use this to compare the selected branch against category behavior in the same scope.",
        meta: [
          categoryContextSnapshot.selectedPctChange !== null
            ? `You ${formatMetricValue(categoryContextSnapshot.selectedPctChange, "percent")}`
            : null,
          categoryContextSnapshot.categoryPctChange !== null
            ? `Cat ${formatMetricValue(categoryContextSnapshot.categoryPctChange, "percent")}`
            : null,
          categoryContextSnapshot.gapToCategory !== null
            ? `Gap ${formatMetricValue(categoryContextSnapshot.gapToCategory, "percent")}`
            : null,
        ]
          .filter(Boolean)
          .join(" | "),
      });
    }

    if (shouldShowCompetitor && competitorContextSnapshot) {
      const topPeer = competitorContextSnapshot.peers.find((peer) => peer.label !== competitorContextSnapshot.selectedEntity);
      tiles.push({
        id: "competitor-context",
        family: "competitor_context",
        tone: "context",
        label: "Check competitor pressure",
        description:
          competitorContextSnapshot.status === "losing"
            ? "Peers are outperforming the selected business. Use this to test whether the issue is competitive."
            : "Use this to compare the selected branch against peer performance in the same scope.",
        meta: [
          `Rank #${competitorContextSnapshot.rankByValue} by value`,
          competitorContextSnapshot.rankByPctChange ? `Rank #${competitorContextSnapshot.rankByPctChange} by %` : null,
          topPeer ? `Top peer ${topPeer.label}` : null,
        ]
          .filter(Boolean)
          .join(" | "),
      });
    }

    return tiles;
  }, [categoryContextSnapshot, competitorContextSnapshot, selectedMetricId, selectedNode, timeContextSnapshot]);

  const drillHelperTiles = useMemo<DrillHelperTile[]>(() => {
    if (!rowsHaveMeaningfulDrill(drillRows)) {
      return [];
    }

    const topBrand = aggregateDrillRowsByDimension(drillRows, "GM_BRAND", 1)[0];
    const topSubBrand = aggregateDrillRowsByDimension(drillRows, "GM_SUB_BRAND", 1)[0];
    const topItem = aggregateDrillRowsByDimension(drillRows, "ITEM_CODE", 1)[0];
    const tiles: DrillHelperTile[] = [];

    if (topBrand) {
      tiles.push({
        id: "drill-brand",
        label: "Open Brand drill",
        description: "Roll the current branch up to Brand to see where the largest commercial signal sits.",
        meta: `${topBrand.label} | ${formatMetricValue(topBrand.value, selectedMetricDefinition?.format ?? "currency")}`,
        viewMode: "GM_BRAND",
      });
    }

    if (topSubBrand) {
      tiles.push({
        id: "drill-sub-brand",
        label: "Open Sub-brand drill",
        description: "Go one level deeper when Brand is still too broad for the selected root-cause branch.",
        meta: `${topSubBrand.label} | ${formatMetricValue(topSubBrand.value, selectedMetricDefinition?.format ?? "currency")}`,
        viewMode: "GM_SUB_BRAND",
      });
    }

    if (topItem) {
      tiles.push({
        id: "drill-item",
        label: "Open SKU drill",
        description: "Use this when the answer is likely hiding at the most exposed item level.",
        meta: `${topItem.label} | ${formatMetricValue(topItem.value, selectedMetricDefinition?.format ?? "currency")}`,
        viewMode: "ITEM_CODE",
      });
    }

    return tiles;
  }, [drillRows, selectedMetricDefinition?.format]);

  const fitCanvasToViewport = useCallback(() => {
    const viewport = viewportRef.current?.getBoundingClientRect();
    if (!viewport) return;

    const availableWidth = Math.max(320, viewport.width - 64);
    const availableHeight = Math.max(320, viewport.height - 48);
    const scale = Math.min(1, Math.max(0.58, Math.min(availableWidth / layout.width, availableHeight / layout.height)));
    const x = (viewport.width - layout.width * scale) / 2;
    const y = Math.max(24, (viewport.height - layout.height * scale) / 2);

    setTransform({ x, y, scale });
  }, [layout.height, layout.width]);

  useEffect(() => {
    pendingTransformRef.current = transform;
  }, [transform]);

  useEffect(() => {
    return () => {
      if (panFrameRef.current !== null) {
        window.cancelAnimationFrame(panFrameRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!tree) return;
    const fitKey = `${tree.id}-${tree.root.value}-${sourceRows?.length ?? 0}`;
    if (lastAutoFitKey.current === fitKey) return;
    lastAutoFitKey.current = fitKey;
    const frame = window.requestAnimationFrame(() => {
      fitCanvasToViewport();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [fitCanvasToViewport, sourceRows?.length, tree]);

  const toggleCollapsed = (nodeId: string) => {
    setCollapsedNodeIds((current) => (current.includes(nodeId) ? current.filter((id) => id !== nodeId) : [...current, nodeId]));
  };

  const focusNode = useCallback((nodeId: string) => {
    const node = nodeMap.get(nodeId);
    const viewport = viewportRef.current?.getBoundingClientRect();
    if (!node || !viewport) return;
    setTransform((current) => ({
      ...current,
      x: viewport.width / 2 - (node.x + node.width / 2) * current.scale,
      y: Math.max(24, viewport.height * 0.16 - node.y * current.scale),
    }));
  }, [nodeMap]);

  const openBranchFromHelper = useCallback(
    (nodeId: string) => {
      setCollapsedNodeIds((current) => current.filter((id) => id !== selectedNode?.id && id !== nodeId));
      setSelectedDerivedNodeId(nodeId);
      setActiveContextFamily(null);
      focusNode(nodeId);
    },
    [focusNode, selectedNode?.id, setSelectedDerivedNodeId],
  );

  const openDrillFromHelper = useCallback((viewMode: DrillViewMode) => {
    setDrillViewMode(viewMode);
    setDrillPanelMode("detailed");
    window.requestAnimationFrame(() => {
      drillRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  const openContextFromHelper = useCallback((family: ContextFamily) => {
    setActiveContextFamily(family);
  }, []);

  if (!tree) return null;

  return (
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-4">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--border)] bg-[linear-gradient(135deg,rgba(255,255,255,0.86),rgba(243,235,221,0.94))] px-5 py-3">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">{tree.scenario}</p>
              <h2 className="mt-1 truncate text-[1.75rem] font-semibold">{workspaceTitle ?? tree.name}</h2>
              {workspaceSubtitle ? (
                <p className="mt-1 max-w-3xl text-sm text-[color:var(--muted-foreground)]">{workspaceSubtitle}</p>
              ) : null}
            </div>
            <div className="flex items-center gap-1">
              <Button size="sm" variant="ghost" className="h-9 w-9 rounded-full p-0" onClick={() => setTransform((current) => ({ ...current, scale: Math.max(0.55, current.scale - 0.08) }))}>
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="ghost" className="h-9 w-9 rounded-full p-0" onClick={() => setTransform((current) => ({ ...current, scale: Math.min(1.3, current.scale + 0.08) }))}>
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="ghost" className="h-9 rounded-full px-3" onClick={fitCanvasToViewport}>
                <Focus className="mr-2 h-4 w-4" />
                Reset view
              </Button>
              {compareTree ? (
                <div className="rounded-full border border-[color:var(--border)] bg-white/85 px-3 py-1.5 text-xs text-[color:var(--muted-foreground)]">
                  Compare: <span className="font-medium text-[color:var(--foreground)]">{compareTree.scenario}</span>
                </div>
              ) : null}
            </div>
          </div>

          <RootCauseTiles
            contextTiles={[selectedNodeContextTile, ...contextActionTiles].filter(
              (tile): tile is ContextHelperTile => Boolean(tile),
            )}
            branchTiles={branchHelperTiles}
            drillTiles={drillHelperTiles}
            onOpenBranch={openBranchFromHelper}
            onOpenDrill={openDrillFromHelper}
            onOpenContext={openContextFromHelper}
          />

          <div
            ref={viewportRef}
            className="relative h-[66vh] min-h-[560px] cursor-grab overflow-hidden overscroll-contain select-none bg-[radial-gradient(circle_at_top,rgba(37,99,235,0.05),transparent_28%),linear-gradient(180deg,#fffefb_0%,#f6efdf_100%)] active:cursor-grabbing"
            style={{ touchAction: "none" }}
            onWheelCapture={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setTransform((current) => ({
                ...current,
                scale: Math.min(1.3, Math.max(0.55, current.scale - event.deltaY * 0.001)),
              }));
            }}
            onMouseDown={(event) => {
              if ((event.target as HTMLElement).closest("[data-node-card]")) return;
              event.preventDefault();
              dragState.current = {
                active: true,
                startX: event.clientX,
                startY: event.clientY,
                originX: transform.x,
                originY: transform.y,
              };
            }}
            onMouseMove={(event) => {
              if (!dragState.current.active) return;
              event.preventDefault();
              pendingTransformRef.current = {
                ...pendingTransformRef.current,
                x: dragState.current.originX + (event.clientX - dragState.current.startX),
                y: dragState.current.originY + (event.clientY - dragState.current.startY),
              };
              if (panFrameRef.current === null) {
                panFrameRef.current = window.requestAnimationFrame(() => {
                  setTransform(pendingTransformRef.current);
                  panFrameRef.current = null;
                });
              }
            }}
            onMouseUp={() => {
              dragState.current.active = false;
            }}
            onMouseLeave={() => {
              dragState.current.active = false;
            }}
          >
            <div
              className="absolute left-0 top-0 origin-top-left"
              style={{
                width: layout.width,
                height: layout.height,
                transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
              }}
            >
              <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
                <defs>
                  <linearGradient id={`workspace-line-${treeId}`} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="rgba(37,99,235,0.38)" />
                    <stop offset="100%" stopColor="rgba(120,113,108,0.22)" />
                  </linearGradient>
                </defs>
                {layout.nodes.filter((node) => node.parentId).map((node) => {
                  const parent = node.parentId ? nodeMap.get(node.parentId) : undefined;
                  if (!parent) return null;
                  const startX = parent.x + parent.width / 2;
                  const startY = parent.y + parent.height;
                  const endX = node.x + node.width / 2;
                  const endY = node.y;
                  const curveY = (startY + endY) / 2;
                  const active = highlightedNodeIds.has(node.id) && highlightedNodeIds.has(parent.id);

                  return (
                    <path
                      key={`${parent.id}-${node.id}`}
                      d={`M ${startX} ${startY} C ${startX} ${curveY}, ${endX} ${curveY}, ${endX} ${endY}`}
                      fill="none"
                      stroke={active ? "#2563eb" : `url(#workspace-line-${treeId})`}
                      strokeWidth={active ? "3.5" : "2.5"}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>

              {layout.nodes.map((item) => {
                const palette = paletteFor(item.node.type);
                const collapsed = collapsedSet.has(item.id);
                const selected = item.id === effectiveSelectedNodeId;
                const softened = effectiveSelectedNodeId ? !highlightedNodeIds.has(item.id) : false;
                const comparison = comparisonSignals.get(item.id);
                const hasPctChange = typeof comparison?.pctChange === "number";
                const hasBenchmark = typeof comparison?.benchmarkPctChange === "number";
                const parentContribution = parentContributionSignals.get(item.id) ?? null;
                const hasParentContribution = typeof parentContribution === "number";
                const hasChildren = item.node.children.length > 0;
                const metricClass = item.node.metadata?.metricClass === "level" ? "level" : "change_driver";
                const isLevelMetric = metricClass === "level";
                const valueClassName = item.node.type === "root" ? "text-[20px]" : "text-[17px]";
                const metricSignals = [
                  {
                    id: "vs-ya",
                    label: "vs YA",
                    value: hasPctChange ? formatMetricValue(comparison?.pctChange ?? 0, "percent") : "n/a",
                    className: hasPctChange
                      ? (comparison?.pctChange ?? 0) >= 0
                        ? "border-emerald-100 bg-emerald-50/90 text-emerald-700"
                        : "border-red-100 bg-red-50/90 text-red-700"
                      : "border-stone-200 bg-stone-50/90 text-stone-500",
                  },
                  {
                    id: "cat",
                    label: "Cat",
                    value: hasBenchmark ? formatMetricValue(comparison?.benchmarkPctChange ?? 0, "percent") : "n/a",
                    className: hasBenchmark
                      ? (comparison?.benchmarkPctChange ?? 0) >= 0
                        ? "border-sky-100 bg-sky-50/90 text-sky-700"
                        : "border-amber-100 bg-amber-50/90 text-amber-700"
                      : "border-stone-200 bg-stone-50/90 text-stone-500",
                  },
                  {
                    id: "parent",
                    label: "Parent",
                    value: hasParentContribution ? formatMetricValue(parentContribution ?? 0, "percent") : "n/a",
                    className: hasParentContribution
                      ? (parentContribution ?? 0) >= 0
                        ? "border-violet-100 bg-violet-50/90 text-violet-700"
                        : "border-rose-100 bg-rose-50/90 text-rose-700"
                      : "border-stone-200 bg-stone-50/90 text-stone-500",
                  },
                ] as Array<{
                  id: string;
                  label: string;
                  value: string;
                  className: string;
                }>;

                return (
                  <div
                    key={item.id}
                    data-node-card
                    role="button"
                    title={item.node.label}
                    tabIndex={0}
                    className={`absolute rounded-[22px] border px-4 py-3 text-left transition ${palette.shadow} ${selected ? "ring-2 ring-blue-200" : ""} ${softened ? "opacity-40" : "opacity-100"} ${
                      isLevelMetric
                        ? "bg-[rgba(255,253,249,0.99)]"
                        : "border-dashed bg-[linear-gradient(180deg,rgba(255,252,248,0.98),rgba(249,245,237,0.98))]"
                    }`}
                    style={{
                      width: item.width,
                      height: item.height,
                      left: item.x,
                      top: item.y,
                      borderColor: `${item.node.color ?? palette.border}45`,
                    }}
                    onClick={() => setSelectedDerivedNodeId(item.id)}
                    onDoubleClick={() => toggleCollapsed(item.id)}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      setSelectedDerivedNodeId(item.id);
                      setContextMenu({ x: event.clientX + 4, y: event.clientY + 4, nodeId: item.id });
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedDerivedNodeId(item.id);
                      }

                      if (event.key === "ArrowDown" && item.node.children.length > 0) {
                        event.preventDefault();
                        setCollapsedNodeIds((current) => current.filter((id) => id !== item.id));
                      }

                      if (event.key === "ArrowUp" && item.node.children.length > 0 && !collapsedSet.has(item.id)) {
                        event.preventDefault();
                        setCollapsedNodeIds((current) => [...current, item.id]);
                      }
                    }}
                  >
                    <div className="grid h-full grid-rows-[auto_1fr_auto] gap-2 overflow-hidden">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <div className={`inline-flex rounded-full px-2 py-[3px] text-[8px] font-semibold uppercase tracking-[0.18em] ${palette.badge}`}>
                              {item.node.type}
                            </div>
                            <div
                              className={`inline-flex rounded-full border px-2 py-[3px] text-[8px] font-semibold uppercase tracking-[0.14em] ${
                                isLevelMetric
                                  ? "border-[color:var(--border)] bg-white/85 text-[color:var(--muted-foreground)]"
                                  : "border-stone-200 bg-stone-50/90 text-stone-600"
                              }`}
                            >
                              {isLevelMetric ? "Level" : "Driver"}
                            </div>
                          </div>
                          <h3 className="mt-1 line-clamp-2 break-words text-[15px] font-semibold leading-[1.12] [overflow-wrap:anywhere]">
                            {item.node.label}
                          </h3>
                          <p className="mt-0.5 text-[10px] text-[color:var(--muted-foreground)]">
                            {hasChildren ? `${item.node.children.length} children` : "Leaf node"}
                            {!isLevelMetric ? " • change driver" : ""}
                          </p>
                        </div>
                        {hasChildren ? (
                          <button
                            type="button"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/5"
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleCollapsed(item.id);
                            }}
                          >
                            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </button>
                        ) : null}
                      </div>

                      <div className="flex items-end justify-between gap-3 self-end">
                        <div className="min-w-0 flex-1">
                          <p className="text-[9px] uppercase tracking-[0.12em] text-[color:var(--muted-foreground)]">Contribution</p>
                          <p className={`mt-1 truncate font-semibold leading-none ${valueClassName}`}>
                            {formatNodeValue(item.node.value, item.node.unit)}
                          </p>
                          <div className="mt-2 grid grid-cols-3 gap-1">
                              {metricSignals.map((signal) => (
                                <div
                                  key={signal.id}
                                  className={`min-w-0 rounded-[10px] border px-1.5 py-1 ${signal.className}`}
                                >
                                  <p className="truncate text-[8px] font-semibold uppercase tracking-[0.12em]">
                                    {signal.label}
                                  </p>
                                  <p className="mt-0.5 truncate text-[10px] font-semibold leading-none">
                                    {signal.value}
                                  </p>
                                </div>
                              ))}
                            </div>
                        </div>
                        {!readOnly ? (
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 rounded-full p-0"
                              onClick={(event) => {
                                event.stopPropagation();
                                addChildNode(treeId, item.id, childTypeFor(item.node.type));
                                setCollapsedNodeIds((current) => current.filter((id) => id !== item.id));
                              }}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 rounded-full p-0"
                              onClick={(event) => {
                                event.stopPropagation();
                                if (item.node.type !== "root") {
                                  addSiblingNode(treeId, item.id, siblingTypeFor(item.node.type));
                                }
                              }}
                              disabled={item.node.type === "root"}
                            >
                              <CopyPlus className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        {selectedNode && sourceRows ? (
          <div ref={drillRef}>
            <DetailedDrillTable
              nodeLabel={selectedNode.label}
              metricLabel={selectedMetricDefinition?.label ?? selectedNode.label}
              metricFormula={selectedMetricDefinition?.formula?.expression}
              rows={drillRows}
              totalRows={sourceRows.length}
              preferredViewMode={drillViewMode}
              onViewModeChange={setDrillViewMode}
              preferredPanelMode={drillPanelMode}
              onPanelModeChange={setDrillPanelMode}
            />
          </div>
        ) : null}
      </div>

      <div className="space-y-4">
        <Inspector
          selectedNode={selectedNode}
          selectedMetricLabel={selectedMetricDefinition?.label ?? null}
          metricAvailability={selectedMetricAvailability}
          collapsed={selectedNode ? collapsedSet.has(selectedNode.id) : false}
          readOnly={readOnly}
          supportingMetrics={supportingMetrics}
          onToggleCollapsed={() => {
            if (selectedNode) toggleCollapsed(selectedNode.id);
          }}
        />

        <ContextLensCard
          activeFamily={activeContextFamily}
          timeSnapshot={timeContextSnapshot}
          categorySnapshot={categoryContextSnapshot}
          competitorSnapshot={competitorContextSnapshot}
          metricFormat={selectedMetricDefinition?.format}
        />

        <GuidedNextActions metricId={selectedMetricId} />

        <Card className="p-4">
          <div className="space-y-2 text-sm text-[color:var(--muted-foreground)]">
            <p className="text-[11px] uppercase tracking-[0.22em]">How to use</p>
            <p>Click a node to inspect it and open the drill beneath the canvas.</p>
            <p>Double click or use the chevron to open and close branches. Drag the background to pan and use zoom controls to recenter the view.</p>
          </div>
        </Card>
      </div>

      {contextMenu ? (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          readOnly={readOnly}
          onClose={() => setContextMenu(null)}
          onExpand={() => {
            setCollapsedNodeIds((current) => current.filter((id) => id !== contextMenu.nodeId));
            setContextMenu(null);
          }}
          onCollapse={() => {
            setCollapsedNodeIds((current) => (current.includes(contextMenu.nodeId) ? current : [...current, contextMenu.nodeId]));
            setContextMenu(null);
          }}
          onAddChild={() => {
            const node = findNode(tree.root, contextMenu.nodeId);
            if (node) addChildNode(treeId, node.id, childTypeFor(node.type));
            setCollapsedNodeIds((current) => current.filter((id) => id !== contextMenu.nodeId));
            setContextMenu(null);
          }}
          onAddSibling={() => {
            const node = findNode(tree.root, contextMenu.nodeId);
            if (node && node.type !== "root") addSiblingNode(treeId, node.id, siblingTypeFor(node.type));
            setContextMenu(null);
          }}
          onDelete={() => {
            const node = findNode(tree.root, contextMenu.nodeId);
            if (node && node.type !== "root") deleteNode(treeId, node.id);
            setContextMenu(null);
          }}
          onFocus={() => {
            focusNode(contextMenu.nodeId);
            setContextMenu(null);
          }}
        />
      ) : null}
    </section>
  );
}

const rowsHaveMeaningfulDrill = (rows: ReturnType<typeof getNodeDrillRows>) => rows.length > 0;
