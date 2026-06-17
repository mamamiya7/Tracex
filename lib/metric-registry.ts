import { getMetricDefinition } from "@/lib/metrics";
import { FactRow } from "@/lib/sample-data";
import {
  MetricAvailabilityStatus,
  MetricDefinition,
  MetricFamily,
  MetricRegistryEntry,
} from "@/lib/semantic-types";

const inferredBlockedFields = (metricId: string): string[] => {
  if (metricId === "feat_only_dollar_chg" || metricId === "feat_only_pct_chg") {
    return ["Feat_Only_Dollar", "Feat_Only_Dollar_YA"];
  }

  if (metricId === "avg_promo_price_ty") {
    return ["Any_Promo_Dollar", "Any_Promo_Units"];
  }

  if (metricId === "avg_no_promo_price_ty") {
    return ["No_Promo_Dollar", "No_Promo_Units"];
  }

  return [];
};

const inferMetricFamily = (metric: MetricDefinition): MetricFamily => {
  if (metric.family) {
    return metric.family;
  }

  const id = metric.id;

  if (id.includes("category")) return "category_context";
  if (id.includes("competitor")) return "competitor_context";
  if (id.includes("period") || id.includes("time")) return "time_context";
  if (id.startsWith("dollar_") || id.startsWith("units_") || id.startsWith("aup_")) return "topline";
  if (id.startsWith("base_")) return "base";
  if (id.startsWith("baseline_")) return "lifecycle";
  if (id.startsWith("incr_") || id.startsWith("incremental_") || id.startsWith("estab_")) return "incremental";
  if (id.includes("price_decr") || id.includes("disp_") || id.includes("feat_") || id.includes("promo")) {
    return "promo_mechanics";
  }
  if (id.includes("tdp") || id.includes("sppdp")) return "distribution";
  if (id.includes("price")) return "pricing";

  return "supporting";
};

const inferAvailability = (metric: MetricDefinition): MetricAvailabilityStatus => {
  if (metric.availability) {
    return metric.availability;
  }

  if ((metric.tags ?? []).includes("blocked")) {
    return "blocked";
  }

  if (metric.metricClass === "change_driver") {
    return "partial";
  }

  return "supported";
};

const inferMissingColumns = (metric: MetricDefinition): string[] => {
  if (metric.missingColumns && metric.missingColumns.length > 0) {
    return metric.missingColumns;
  }

  const inferred = inferredBlockedFields(metric.id);
  if (inferred.length > 0) {
    return inferred;
  }

  return [];
};

const hasPctBasis = (metric: MetricDefinition, availableFields: Set<string>) =>
  Boolean(metric.tyField && metric.yaField && availableFields.has(metric.tyField) && availableFields.has(metric.yaField));

export const buildMetricRegistryEntry = (
  metricId: string,
  sampleRows?: FactRow[],
): MetricRegistryEntry | null => {
  const metric = getMetricDefinition(metricId);
  if (!metric) {
    return null;
  }

  const availableFields = new Set<string>(sampleRows?.[0] ? Object.keys(sampleRows[0]) : []);
  const missingColumns = inferMissingColumns(metric);

  return {
    ...metric,
    metricClass: metric.metricClass ?? "change_driver",
    family: inferMetricFamily(metric),
    availability: inferAvailability(metric),
    benchmarkEligible: metric.benchmarkEligible ?? false,
    hasPctBasis: sampleRows ? hasPctBasis(metric, availableFields) : Boolean(metric.tyField && metric.yaField),
    missingColumns,
  };
};

export const buildMetricRegistry = (metricIds: string[], sampleRows?: FactRow[]) =>
  metricIds
    .map((metricId) => buildMetricRegistryEntry(metricId, sampleRows))
    .filter((entry): entry is MetricRegistryEntry => entry !== null);
