import { evaluateMetric, evaluateMetricPctChange, filterRows } from "@/lib/analytics";
import { FactRow } from "@/lib/sample-data";
import {
  CategoryContextSnapshot,
  CompetitorContextEntity,
  CompetitorContextSnapshot,
  TimeContextPoint,
  TimeContextSnapshot,
} from "@/lib/semantic-types";

type FilterState = Record<string, string[]>;

const safeDivide = (numerator: number, denominator: number) => (denominator === 0 ? 0 : numerator / denominator);

const rankBy = (
  items: { label: string; value: number; pctChange: number | null }[],
  targetLabel: string,
  field: "value" | "pctChange",
) => {
  const sorted = [...items].sort((left, right) => {
    const rightValue = right[field] ?? Number.NEGATIVE_INFINITY;
    const leftValue = left[field] ?? Number.NEGATIVE_INFINITY;
    return rightValue - leftValue;
  });

  const index = sorted.findIndex((item) => item.label === targetLabel);
  return index === -1 ? null : index + 1;
};

const deriveTrendDirection = (points: TimeContextPoint[]): TimeContextSnapshot["trendDirection"] => {
  if (points.length <= 1) return "flat";

  let positive = 0;
  let negative = 0;

  for (const point of points) {
    if (point.value > 0) positive += 1;
    if (point.value < 0) negative += 1;
  }

  if (positive > 0 && negative === 0) return "up";
  if (negative > 0 && positive === 0) return "down";
  if (positive === 0 && negative === 0) return "flat";
  return "mixed";
};

export const buildTimeContextSnapshot = ({
  metricId,
  allRows,
  filters,
  periods,
}: {
  metricId: string;
  allRows: FactRow[];
  filters: FilterState;
  periods: string[];
}): TimeContextSnapshot => {
  const points = periods.map<TimeContextPoint>((periodKey) => {
    const rows = filterRows(allRows, {
      ...filters,
      periods: [periodKey],
    });

    return {
      periodKey,
      label: periodKey,
      value: evaluateMetric(metricId, rows),
      pctChange: evaluateMetricPctChange(metricId, rows),
    };
  });

  const nonZeroSigns = points
    .map((point) => Math.sign(point.value))
    .filter((sign) => sign !== 0);
  const firstSign = nonZeroSigns[0] ?? 0;
  const persistenceScore =
    nonZeroSigns.length === 0 ? 0 : safeDivide(nonZeroSigns.filter((sign) => sign === firstSign).length, nonZeroSigns.length);

  return {
    metricId,
    points,
    trendDirection: deriveTrendDirection(points),
    persistenceScore,
    isPersistent: persistenceScore >= 0.6 && nonZeroSigns.length >= 2,
  };
};

export const buildCategoryContextSnapshot = ({
  metricId,
  selectedRows,
  categoryRows,
}: {
  metricId: string;
  selectedRows: FactRow[];
  categoryRows: FactRow[];
}): CategoryContextSnapshot => {
  const selectedValue = evaluateMetric(metricId, selectedRows);
  const selectedPctChange = evaluateMetricPctChange(metricId, selectedRows);
  const categoryValue = evaluateMetric(metricId, categoryRows);
  const categoryPctChange = evaluateMetricPctChange(metricId, categoryRows);
  const gapToCategory =
    selectedPctChange === null || categoryPctChange === null ? null : selectedPctChange - categoryPctChange;

  let status: CategoryContextSnapshot["status"] = "unknown";

  if (gapToCategory !== null) {
    if (gapToCategory > 0.01) status = "leading";
    else if (gapToCategory < -0.01) status = "lagging";
    else status = "in_line";
  }

  return {
    metricId,
    selectedValue,
    selectedPctChange,
    categoryValue,
    categoryPctChange,
    gapToCategory,
    status,
  };
};

export const buildCompetitorContextSnapshot = ({
  metricId,
  rows,
  competitorField,
  selectedEntity,
  peerLimit = 5,
}: {
  metricId: string;
  rows: FactRow[];
  competitorField: "GM_MANUF" | "GM_BRAND" | "GM_SUB_BRAND";
  selectedEntity: string;
  peerLimit?: number;
}): CompetitorContextSnapshot => {
  const grouped = new Map<string, FactRow[]>();

  for (const row of rows) {
    const label = String(row[competitorField] ?? "n/a");
    const existing = grouped.get(label) ?? [];
    existing.push(row);
    grouped.set(label, existing);
  }

  const peers = Array.from(grouped.entries()).map<CompetitorContextEntity>(([label, peerRows]) => ({
    label,
    value: evaluateMetric(metricId, peerRows),
    pctChange: evaluateMetricPctChange(metricId, peerRows),
  }));

  const selectedPeer = peers.find((peer) => peer.label === selectedEntity) ?? {
    label: selectedEntity,
    value: 0,
    pctChange: null,
  };

  const rankByValue = rankBy(peers, selectedEntity, "value") ?? peers.length + 1;
  const rankByPctChange = rankBy(peers, selectedEntity, "pctChange");

  const topPeers = [...peers]
    .sort((left, right) => Math.abs(right.value) - Math.abs(left.value))
    .slice(0, peerLimit);

  let status: CompetitorContextSnapshot["status"] = "unknown";
  if (selectedPeer.pctChange !== null && rankByPctChange !== null) {
    if (rankByPctChange === 1) status = "gaining";
    else if (rankByPctChange >= Math.max(2, Math.ceil(peers.length / 2))) status = "losing";
    else status = "mixed";
  }

  return {
    metricId,
    selectedEntity,
    selectedValue: selectedPeer.value,
    selectedPctChange: selectedPeer.pctChange,
    rankByValue,
    rankByPctChange,
    peers: topPeers,
    status,
  };
};
