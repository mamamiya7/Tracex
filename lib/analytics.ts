import { findNode } from "@/lib/calculations";
import { getDecompositionTemplate } from "@/lib/decomposition-templates";
import { getMetricDefinition } from "@/lib/metrics";
import { FactRow } from "@/lib/sample-data";
import { TemplateNodeDefinition } from "@/lib/semantic-types";
import { DecompositionNode, DecompositionTree } from "@/lib/types";

type FilterState = Record<string, string[]>;

export interface DrillMetricValue {
  metricId: string;
  label: string;
  format: "currency" | "number" | "percent" | "ratio" | "text";
  value: number;
}

export interface DrillRow {
  id: string;
  dimensions: Record<string, string>;
  metric: DrillMetricValue;
  anchors: DrillMetricValue[];
}

export interface DimensionContributor {
  label: string;
  value: number;
}

export interface AnalysisAnswerSummary {
  nodeLabel: string;
  leadBranch: {
    label: string;
    value: number;
    shareOfAbsRoot: number;
  } | null;
  secondaryBranch: {
    label: string;
    value: number;
    shareOfAbsRoot: number;
  } | null;
  topBrand: DimensionContributor | null;
  topItem: DimensionContributor | null;
  topPositiveItem: DimensionContributor | null;
  topNegativeItem: DimensionContributor | null;
}

export interface NodeComparisonSignal {
  pctChange: number | null;
  benchmarkPctChange: number | null;
}

export interface MetricAvailability {
  metricId: string;
  metricClass: "level" | "change_driver";
  benchmarkEligible: boolean;
  hasPctBasis: boolean;
  missingFields: string[];
}

const filterFieldMap: Record<string, string> = {
  category: "Category",
  markets: "Markets",
  periods: "Periods",
  gm_manuf: "GM_MANUF",
  gm_franchise: "GM_FRANCHISE",
  gm_brand: "GM_BRAND",
  gm_sub_brand: "GM_SUB_BRAND",
  gm_size: "GM_SIZE",
  new_disco_estab: "NDE",
  item: "ITEM_CODE",
};

const defaultDrillDimensions = [
  "Markets",
  "Periods",
  "GM_MANUF",
  "GM_FRANCHISE",
  "GM_BRAND",
  "GM_SUB_BRAND",
  "GM_SIZE",
  "NDE",
  "ITEM_CODE",
];

const defaultDrillAnchorMetricIds = ["dollar_ty", "dollar_ya", "dollar_chg_ya", "units_ty", "units_chg_ya"];

const toNumber = (value: unknown) => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
};

const safeDivide = (numerator: number, denominator: number) => (denominator === 0 ? 0 : numerator / denominator);

const sumField = (rows: FactRow[], field: string) =>
  rows.reduce((sum, row) => sum + toNumber(row[field]), 0);

export const buildCategoryBenchmarkFilters = (filters: FilterState): FilterState => ({
  ...filters,
  gm_manuf: [],
  gm_franchise: [],
  gm_brand: [],
  gm_sub_brand: [],
  gm_size: [],
  item: [],
});

export const filterRows = (rows: FactRow[], filters: FilterState) =>
  rows.filter((row) =>
    Object.entries(filters).every(([filterId, values]) => {
      if (!values || values.length === 0) {
        return true;
      }

      const field = filterFieldMap[filterId];
      if (!field) {
        return true;
      }

      const currentValue = row[field];
      if (currentValue === null || currentValue === undefined || currentValue === "") {
        return false;
      }

      return values.includes(String(currentValue));
    }),
  );

const averageField = (rows: FactRow[], field: string) => {
  const values = rows.map((row) => toNumber(row[field])).filter((value) => value !== 0);
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const aggregateMetricField = (
  rows: FactRow[],
  field: string | undefined,
  aggregation: "sum" | "average" | "ratio" | "formula",
) => {
  if (!field) {
    return null;
  }

  return aggregation === "average" ? averageField(rows, field) : sumField(rows, field);
};

export const evaluateMetric = (metricId: string, rows: FactRow[]): number => {
  const metric = getMetricDefinition(metricId);
  if (!metric) {
    return 0;
  }

  switch (metricId) {
    case "dollar_ty":
      return sumField(rows, "Dollar");
    case "dollar_ya":
      return sumField(rows, "Dollar_YA");
    case "dollar_chg_ya":
      return sumField(rows, "Dollar_Chg_YA");
    case "dollar_pct_chg":
      return safeDivide(
        evaluateMetric("dollar_ty", rows) - evaluateMetric("dollar_ya", rows),
        evaluateMetric("dollar_ya", rows),
      );
    case "units_ty":
      return rows.reduce((sum, row) => sum + toNumber(row.Units), 0);
    case "units_ya":
      return sumField(rows, "Units_YA");
    case "units_chg_ya":
      return evaluateMetric("units_ty", rows) - evaluateMetric("units_ya", rows);
    case "units_pct_chg":
      return safeDivide(evaluateMetric("units_ty", rows), evaluateMetric("units_ya", rows)) - 1;
    case "aup_ty":
      return safeDivide(evaluateMetric("dollar_ty", rows), evaluateMetric("units_ty", rows));
    case "aup_ya":
      return safeDivide(evaluateMetric("dollar_ya", rows), evaluateMetric("units_ya", rows));
    case "aup_pct_chg":
      return safeDivide(evaluateMetric("aup_ty", rows), evaluateMetric("aup_ya", rows)) - 1;
    case "base_dollar_chg_ya":
      return sumField(rows, "Base_Dollar_Chg_YA");
    case "base_pct_chg":
      return safeDivide(evaluateMetric("base_dollar_chg_ya", rows), sumField(rows, "Base_Dollar_YA"));
    case "incr_dollar_chg_ya":
      return sumField(rows, "Incr_Dollar_Chg_YA");
    case "incr_pct_chg":
      return safeDivide(evaluateMetric("incr_dollar_chg_ya", rows), sumField(rows, "Incr_Dollar_YA"));
    case "base_avg_price_ty":
      return safeDivide(sumField(rows, "Base_Dollar"), sumField(rows, "Base_Units"));
    case "base_avg_price_ya":
      return safeDivide(sumField(rows, "Base_Dollar_YA"), sumField(rows, "Base_Units_YA"));
    case "base_avg_price_pct_chg":
      return safeDivide(evaluateMetric("base_avg_price_ty", rows), evaluateMetric("base_avg_price_ya", rows)) - 1;
    case "incr_avg_price_ty":
      return safeDivide(sumField(rows, "Incr_Dollar"), sumField(rows, "Incr_Units"));
    case "incr_avg_price_ya":
      return safeDivide(sumField(rows, "Incr_Dollar_YA"), sumField(rows, "Incr_Units_YA"));
    case "incr_avg_price_pct_chg":
      return safeDivide(evaluateMetric("incr_avg_price_ty", rows), evaluateMetric("incr_avg_price_ya", rows)) - 1;
    case "baseline_new":
      return sumField(rows, "Baseline___New");
    case "baseline_disco":
      return sumField(rows, "Baseline___Disco");
    case "baseline_estab":
      return sumField(rows, "Baseline___Estab");
    case "contb_baseline_new":
      return safeDivide(
        evaluateMetric("baseline_new", rows),
        Math.abs(evaluateMetric("baseline_new", rows)) +
          Math.abs(evaluateMetric("baseline_disco", rows)) +
          Math.abs(evaluateMetric("baseline_estab", rows)),
      );
    case "contb_baseline_disco":
      return safeDivide(
        evaluateMetric("baseline_disco", rows),
        Math.abs(evaluateMetric("baseline_new", rows)) +
          Math.abs(evaluateMetric("baseline_disco", rows)) +
          Math.abs(evaluateMetric("baseline_estab", rows)),
      );
    case "contb_baseline_estab":
      return safeDivide(
        evaluateMetric("baseline_estab", rows),
        Math.abs(evaluateMetric("baseline_new", rows)) +
          Math.abs(evaluateMetric("baseline_disco", rows)) +
          Math.abs(evaluateMetric("baseline_estab", rows)),
      );
    case "base_estab_disc":
      return sumField(rows, "Base_Estab_Disc");
    case "contb_base_estab_disc":
      return safeDivide(
        evaluateMetric("base_estab_disc", rows),
        Math.abs(evaluateMetric("base_estab_disc", rows)) + Math.abs(evaluateMetric("base_estab_turns", rows)),
      );
    case "base_estab_turns":
      return sumField(rows, "Base_Estab_Turns");
    case "contb_base_estab_turns":
      return safeDivide(
        evaluateMetric("base_estab_turns", rows),
        Math.abs(evaluateMetric("base_estab_disc", rows)) + Math.abs(evaluateMetric("base_estab_turns", rows)),
      );
    case "incremental_new":
      return sumField(rows, "Incremental___New");
    case "incremental_disco":
      return sumField(rows, "Incremental___Disco");
    case "incremental_estab":
      return sumField(rows, "Incremental___Estab");
    case "contb_incremental_new":
      return safeDivide(
        evaluateMetric("incremental_new", rows),
        Math.abs(evaluateMetric("incremental_new", rows)) +
          Math.abs(evaluateMetric("incremental_disco", rows)) +
          Math.abs(evaluateMetric("incremental_estab", rows)),
      );
    case "contb_incremental_disco":
      return safeDivide(
        evaluateMetric("incremental_disco", rows),
        Math.abs(evaluateMetric("incremental_new", rows)) +
          Math.abs(evaluateMetric("incremental_disco", rows)) +
          Math.abs(evaluateMetric("incremental_estab", rows)),
      );
    case "contb_incremental_estab":
      return safeDivide(
        evaluateMetric("incremental_estab", rows),
        Math.abs(evaluateMetric("incremental_new", rows)) +
          Math.abs(evaluateMetric("incremental_disco", rows)) +
          Math.abs(evaluateMetric("incremental_estab", rows)),
      );
    case "estab_no_merch":
      return sumField(rows, "Estab_No_Merch");
    case "contb_incr_estab_no_merch":
      return safeDivide(
        evaluateMetric("estab_no_merch", rows),
        Math.abs(evaluateMetric("estab_no_merch", rows)) +
          Math.abs(evaluateMetric("estab_base_chg", rows)) +
          Math.abs(evaluateMetric("estab_merch_support", rows)) +
          Math.abs(evaluateMetric("estab_lift", rows)),
      );
    case "estab_base_chg":
      return sumField(rows, "Estab_Base_Chg");
    case "contb_incr_estab_base_chg":
      return safeDivide(
        evaluateMetric("estab_base_chg", rows),
        Math.abs(evaluateMetric("estab_no_merch", rows)) +
          Math.abs(evaluateMetric("estab_base_chg", rows)) +
          Math.abs(evaluateMetric("estab_merch_support", rows)) +
          Math.abs(evaluateMetric("estab_lift", rows)),
      );
    case "estab_merch_support":
      return sumField(rows, "Estab_Merch_Support");
    case "contb_incr_estab_merch_support":
      return safeDivide(
        evaluateMetric("estab_merch_support", rows),
        Math.abs(evaluateMetric("estab_no_merch", rows)) +
          Math.abs(evaluateMetric("estab_base_chg", rows)) +
          Math.abs(evaluateMetric("estab_merch_support", rows)) +
          Math.abs(evaluateMetric("estab_lift", rows)),
      );
    case "estab_lift":
      return sumField(rows, "Estab_Lift");
    case "contb_incr_estab_lift":
      return safeDivide(
        evaluateMetric("estab_lift", rows),
        Math.abs(evaluateMetric("estab_no_merch", rows)) +
          Math.abs(evaluateMetric("estab_base_chg", rows)) +
          Math.abs(evaluateMetric("estab_merch_support", rows)) +
          Math.abs(evaluateMetric("estab_lift", rows)),
      );
    case "estab_disc":
      return sumField(rows, "Estab_Disc");
    case "contb_incr_estab_disc":
      return safeDivide(
        evaluateMetric("estab_disc", rows),
        Math.abs(evaluateMetric("estab_disc", rows)) + Math.abs(evaluateMetric("estab_effect", rows)),
      );
    case "estab_effect":
      return sumField(rows, "Estab_Effect");
    case "contb_incr_estab_effect":
      return safeDivide(
        evaluateMetric("estab_effect", rows),
        Math.abs(evaluateMetric("estab_disc", rows)) + Math.abs(evaluateMetric("estab_effect", rows)),
      );
    case "contb_base_dollar":
      return safeDivide(
        evaluateMetric("base_dollar_chg_ya", rows),
        Math.abs(evaluateMetric("base_dollar_chg_ya", rows)) + Math.abs(evaluateMetric("incr_dollar_chg_ya", rows)),
      );
    case "contb_incr_dollar":
      return safeDivide(
        evaluateMetric("incr_dollar_chg_ya", rows),
        Math.abs(evaluateMetric("base_dollar_chg_ya", rows)) + Math.abs(evaluateMetric("incr_dollar_chg_ya", rows)),
      );
    case "price_decr_only_dollar":
      return sumField(rows, "Price_Decr_Only_Dollar");
    case "disp_only_dollar":
      return sumField(rows, "Disp_Only_Dollar");
    case "disp_only_chg":
      return sumField(rows, "Disp_Only_Dollar") - sumField(rows, "Disp_Only_Dollar_YA");
    case "disp_only_pct_chg":
      return safeDivide(sumField(rows, "Disp_Only_Dollar"), sumField(rows, "Disp_Only_Dollar_YA")) - 1;
    case "feat_only_dollar_chg":
      return rows.reduce(
        (sum, row) => sum + (toNumber(row.Feat_Only_Dollar) - toNumber(row.Feat_Only_Dollar_YA)),
        0,
      );
    case "feat_and_disp_only_dollar":
      return sumField(rows, "Feat_and_Disp_Only_Dollar");
    case "feat_and_disp_only_chg":
      return sumField(rows, "Feat_and_Disp_Only_Dollar") - sumField(rows, "Feat_and_Disp_Only_Dollar_YA");
    case "feat_and_disp_only_pct_chg":
      return safeDivide(sumField(rows, "Feat_and_Disp_Only_Dollar"), sumField(rows, "Feat_and_Disp_Only_Dollar_YA")) - 1;
    case "feat_and_price_decr_dollar":
      return sumField(rows, "Feat_and_Price_Decr_Dollar");
    case "feat_and_price_decr_chg":
      return sumField(rows, "Feat_and_Price_Decr_Dollar") - sumField(rows, "Feat_and_Price_Decr_Dollar_YA");
    case "feat_and_price_decr_pct_chg":
      return safeDivide(sumField(rows, "Feat_and_Price_Decr_Dollar"), sumField(rows, "Feat_and_Price_Decr_Dollar_YA")) - 1;
    case "disp_and_price_decr_dollar":
      return sumField(rows, "Disp_and_Price_Decr_Dollar");
    case "disp_and_price_decr_chg":
      return sumField(rows, "Disp_and_Price_Decr_Dollar") - sumField(rows, "Disp_and_Price_Decr_Dollar_YA");
    case "disp_and_price_decr_pct_chg":
      return safeDivide(sumField(rows, "Disp_and_Price_Decr_Dollar"), sumField(rows, "Disp_and_Price_Decr_Dollar_YA")) - 1;
    case "feat_and_disp_and_price_decr_dollar":
      return sumField(rows, "Feat_and_Disp_and_Price_Decr_Dollar");
    case "feat_and_disp_and_price_decr_chg":
      return (
        sumField(rows, "Feat_and_Disp_and_Price_Decr_Dollar") -
        sumField(rows, "Feat_and_Disp_and_Price_Decr_Dollar_YA")
      );
    case "feat_and_disp_and_price_decr_pct_chg":
      return (
        safeDivide(
          sumField(rows, "Feat_and_Disp_and_Price_Decr_Dollar"),
          sumField(rows, "Feat_and_Disp_and_Price_Decr_Dollar_YA"),
        ) - 1
      );
    case "price_decr_only_chg":
      return sumField(rows, "Price_Decr_Only_Dollar") - sumField(rows, "Price_Decr_Only_Dollar_YA");
    case "price_decr_only_pct_chg":
      return safeDivide(sumField(rows, "Price_Decr_Only_Dollar"), sumField(rows, "Price_Decr_Only_Dollar_YA")) - 1;
    case "tdp_ty":
      return averageField(rows, "Total_Wghtd_Dist_Points__TDP_");
    case "tdp_pct_chg":
      return safeDivide(
        averageField(rows, "Total_Wghtd_Dist_Points__TDP_") -
          averageField(rows, "Total_Wghtd_Dist_Points__TDP__YA"),
        averageField(rows, "Total_Wghtd_Dist_Points__TDP__YA"),
      );
    case "dollar_sppdp_ty":
      return averageField(rows, "Dollar_SPPDP");
    case "avg_promo_price_ty":
      return safeDivide(
        sumField(rows, "Any_Promo_Dollar"),
        sumField(rows, "Any_Promo_Units"),
      );
    case "avg_no_promo_price_ty":
      return safeDivide(
        sumField(rows, "No_Promo_Dollar"),
        sumField(rows, "No_Promo_Units"),
      );
    case "qm_lift_pct": {
      const tyNumerator = rows.reduce(
        (sum, row) =>
          sum +
          toNumber(row.Feat_Only_Incr_Dollar) +
          toNumber(row["Disp Only Incr $"]) +
          toNumber(row["Feat & Disp Only Incr $"]),
        0,
      );
      const tyDenominator = rows.reduce(
        (sum, row) =>
          sum +
          toNumber(row["Disp Only Base $"]) +
          toNumber(row.Feat_Only_Base_Dollar) +
          toNumber(row["Feat & Disp Only Base $"]),
        0,
      );
      const lyNumerator = rows.reduce(
        (sum, row) =>
          sum +
          toNumber(row.Feat_Only_Incr_Dollar_YA) +
          toNumber(row["Disp Only Incr $ YA"]) +
          toNumber(row["Feat & Disp Only Incr $ YA"]),
        0,
      );
      const lyDenominator = rows.reduce(
        (sum, row) =>
          sum +
          toNumber(row["Disp Only Base $ YA"]) +
          toNumber(row.Feat_Only_Base_Dollar_YA) +
          toNumber(row["Feat & Disp Only Base $ YA"]),
        0,
      );
      const tyLift = safeDivide(tyNumerator, tyDenominator) * 100;
      const lyLift = safeDivide(lyNumerator, lyDenominator) * 100;
      return safeDivide(tyLift - lyLift, lyLift);
    }
    case "qm_support_pct": {
      const tySupport =
        safeDivide(
          rows.reduce(
            (sum, row) =>
              sum +
              toNumber(row["Disp Only $"]) +
              toNumber(row.Feat_Only_Dollar) +
              toNumber(row["Feat & Disp Only $"]),
            0,
          ),
          evaluateMetric("dollar_ty", rows),
        ) * 100;
      const lySupport =
        safeDivide(
          rows.reduce(
            (sum, row) =>
              sum +
              toNumber(row["Disp Only $ YA"]) +
              toNumber(row.Feat_Only_Dollar_YA) +
              toNumber(row["Feat & Disp Only $ YA"]),
            0,
          ),
          evaluateMetric("dollar_ya", rows),
        ) * 100;
      return safeDivide(tySupport - lySupport, lySupport);
    }
    default: {
      if (metric.sourceFields && metric.sourceFields.length > 0) {
        const [field] = metric.sourceFields;
        return metric.aggregation === "average"
          ? averageField(rows, field)
          : rows.reduce((sum, row) => sum + toNumber(row[field]), 0);
      }
      return 0;
    }
  }
};

export const evaluateMetricPctChange = (metricId: string, rows: FactRow[]): number | null => {
  const metric = getMetricDefinition(metricId);

  if (metric?.pctMetricId && metric.pctMetricId !== metricId) {
    return evaluateMetric(metric.pctMetricId, rows);
  }

  const tyValue = aggregateMetricField(rows, metric?.tyField, metric?.aggregation ?? "sum");
  const yaValue = aggregateMetricField(rows, metric?.yaField, metric?.aggregation ?? "sum");

  if (tyValue !== null && yaValue !== null) {
    return safeDivide(tyValue, yaValue) - 1;
  }

  switch (metricId) {
    case "dollar_chg_ya":
    case "dollar_ty":
    case "dollar_ya":
      return safeDivide(evaluateMetric("dollar_ty", rows), evaluateMetric("dollar_ya", rows)) - 1;
    case "dollar_pct_chg":
      return evaluateMetric("dollar_pct_chg", rows);
    case "units_chg_ya":
    case "units_ty":
    case "units_ya":
      return safeDivide(evaluateMetric("units_ty", rows), evaluateMetric("units_ya", rows)) - 1;
    case "units_pct_chg":
      return evaluateMetric("units_pct_chg", rows);
    case "aup_ty":
    case "aup_ya":
      return safeDivide(evaluateMetric("aup_ty", rows), evaluateMetric("aup_ya", rows)) - 1;
    case "aup_pct_chg":
      return evaluateMetric("aup_pct_chg", rows);
    case "base_dollar_chg_ya": {
      const current = sumField(rows, "Base_Dollar");
      const ya = sumField(rows, "Base_Dollar_YA");
      return safeDivide(current, ya) - 1;
    }
    case "base_pct_chg":
      return evaluateMetric("base_pct_chg", rows);
    case "base_avg_price_pct_chg":
      return evaluateMetric("base_avg_price_pct_chg", rows);
    case "incr_dollar_chg_ya": {
      const current = sumField(rows, "Incr_Dollar");
      const ya = sumField(rows, "Incr_Dollar_YA");
      return safeDivide(current, ya) - 1;
    }
    case "incr_pct_chg":
      return evaluateMetric("incr_pct_chg", rows);
    case "incr_avg_price_pct_chg":
      return evaluateMetric("incr_avg_price_pct_chg", rows);
    case "price_decr_only_dollar": {
      const current = sumField(rows, "Price_Decr_Only_Dollar");
      const ya = sumField(rows, "Price_Decr_Only_Dollar_YA");
      return safeDivide(current, ya) - 1;
    }
    case "price_decr_only_pct_chg":
      return evaluateMetric("price_decr_only_pct_chg", rows);
    case "disp_only_dollar": {
      const current = sumField(rows, "Disp_Only_Dollar");
      const ya = sumField(rows, "Disp_Only_Dollar_YA");
      return safeDivide(current, ya) - 1;
    }
    case "disp_only_pct_chg":
      return evaluateMetric("disp_only_pct_chg", rows);
    case "feat_only_dollar_chg": {
      const current = sumField(rows, "Feat_Only_Dollar");
      const ya = sumField(rows, "Feat_Only_Dollar_YA");
      return safeDivide(current, ya) - 1;
    }
    case "feat_and_disp_only_dollar": {
      const current = sumField(rows, "Feat_and_Disp_Only_Dollar");
      const ya = sumField(rows, "Feat_and_Disp_Only_Dollar_YA");
      return safeDivide(current, ya) - 1;
    }
    case "feat_and_disp_only_pct_chg":
      return evaluateMetric("feat_and_disp_only_pct_chg", rows);
    case "feat_and_price_decr_dollar": {
      const current = sumField(rows, "Feat_and_Price_Decr_Dollar");
      const ya = sumField(rows, "Feat_and_Price_Decr_Dollar_YA");
      return safeDivide(current, ya) - 1;
    }
    case "feat_and_price_decr_pct_chg":
      return evaluateMetric("feat_and_price_decr_pct_chg", rows);
    case "disp_and_price_decr_dollar": {
      const current = sumField(rows, "Disp_and_Price_Decr_Dollar");
      const ya = sumField(rows, "Disp_and_Price_Decr_Dollar_YA");
      return safeDivide(current, ya) - 1;
    }
    case "disp_and_price_decr_pct_chg":
      return evaluateMetric("disp_and_price_decr_pct_chg", rows);
    case "feat_and_disp_and_price_decr_dollar": {
      const current = sumField(rows, "Feat_and_Disp_and_Price_Decr_Dollar");
      const ya = sumField(rows, "Feat_and_Disp_and_Price_Decr_Dollar_YA");
      return safeDivide(current, ya) - 1;
    }
    case "feat_and_disp_and_price_decr_pct_chg":
      return evaluateMetric("feat_and_disp_and_price_decr_pct_chg", rows);
    case "tdp_ty":
      return evaluateMetric("tdp_pct_chg", rows);
    default:
      return null;
  }
};

const metricUnit = (metricId: string) => {
  const metric = getMetricDefinition(metricId);
  if (!metric) return "$";
  if (metric.format === "percent") return "%";
  if (metric.format === "currency") return "$";
  return "";
};

const nodeTypeFor = (metricId: string, depth: number): DecompositionNode["type"] => {
  if (depth === 0) return "root";
  if (metricId.includes("base_") || metricId === "baseline_estab" || metricId.startsWith("baseline_")) {
    return "base";
  }
  if (metricId.includes("incr_") || metricId.startsWith("incremental_") || metricId.startsWith("estab_")) {
    return "incremental";
  }
  return depth === 1 ? "driver" : "subdriver";
};

const buildNodeFromTemplate = (
  templateNode: TemplateNodeDefinition,
  rows: FactRow[],
  depth = 0,
): DecompositionNode => {
  const metric = getMetricDefinition(templateNode.metricId);

  return {
    id: templateNode.id,
    label: templateNode.label,
    value: evaluateMetric(templateNode.metricId, rows),
    unit: metricUnit(templateNode.metricId),
    formula: metric?.formula?.expression ?? "",
    type: nodeTypeFor(templateNode.metricId, depth),
    color:
      depth === 0
        ? "#2563eb"
        : templateNode.metricId.includes("base")
          ? "#0f766e"
          : templateNode.metricId.includes("incr") || templateNode.metricId.includes("estab")
            ? "#c2410c"
            : "#7c2d12",
    editable: false,
    metadata: {
      metricId: templateNode.metricId,
      intent: templateNode.intent,
      supportingMetricIds: templateNode.supportingMetricIds ?? [],
      metricClass: metric?.metricClass ?? "change_driver",
      benchmarkEligible: metric?.benchmarkEligible ?? false,
    },
    children: (templateNode.children ?? []).map((child) => buildNodeFromTemplate(child, rows, depth + 1)),
  };
};

export const buildTreeFromTemplate = (
  templateId: string,
  rootMetricId: string,
  rows: FactRow[],
): DecompositionTree => {
  const template = getDecompositionTemplate(templateId);
  const rootMetric = getMetricDefinition(rootMetricId);

  if (!template || !rootMetric) {
    return {
      id: "derived-empty",
      name: "Derived Workspace",
      scenario: "Filtered sample data",
      root: {
        id: "empty",
        label: "No template selected",
        value: 0,
        unit: "$",
        type: "root",
        editable: false,
        children: [],
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  const rootTemplate = {
    ...template.tree,
    label: rootMetric.label,
    metricId: rootMetricId,
  };

  const root = buildNodeFromTemplate(rootTemplate, rows, 0);

  return {
    id: `derived-${templateId}-${rootMetricId}`,
    name: template.label,
    scenario: "Filtered sample data",
    root,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

export const getNodeMetricSummary = (tree: DecompositionTree, nodeId: string, rows: FactRow[]) => {
  const node = findNode(tree.root, nodeId);
  if (!node) {
    return [];
  }

  const supportingMetricIds = Array.isArray(node.metadata?.supportingMetricIds)
    ? (node.metadata?.supportingMetricIds as string[])
    : [];

  return supportingMetricIds.map((metricId) => ({
    metricId,
    label: getMetricDefinition(metricId)?.label ?? metricId,
    value: evaluateMetric(metricId, rows),
    format: getMetricDefinition(metricId)?.format ?? "number",
  }));
};

export const getNodeDrillRows = (
  tree: DecompositionTree,
  nodeId: string,
  rows: FactRow[],
  limit = 250,
): DrillRow[] => {
  const node = findNode(tree.root, nodeId);
  const metricId = typeof node?.metadata?.metricId === "string" ? node.metadata.metricId : null;
  const metric = metricId ? getMetricDefinition(metricId) : null;

  if (!node || !metricId || !metric) {
    return [];
  }

  const anchorMetricIds = [metricId, ...defaultDrillAnchorMetricIds.filter((candidate) => candidate !== metricId)];

  const mappedRows = rows.map((row, index) => {
    const metricValue = evaluateMetric(metricId, [row]);

    return {
      id: `${nodeId}-${index}`,
      dimensions: defaultDrillDimensions.reduce<Record<string, string>>((result, field) => {
        const value = row[field];
        result[field] = value === null || value === undefined || value === "" ? "n/a" : String(value);
        return result;
      }, {}),
      metric: {
        metricId,
        label: metric.label,
        format: metric.format,
        value: metricValue,
      },
      anchors: anchorMetricIds
        .filter((candidate) => candidate !== metricId)
        .map((candidate) => {
          const definition = getMetricDefinition(candidate);
          return {
            metricId: candidate,
            label: definition?.label ?? candidate,
            format: definition?.format ?? "number",
            value: evaluateMetric(candidate, [row]),
          };
        }),
    };
  });

  const nonZeroRows = mappedRows.filter((row) => Math.abs(row.metric.value) > 0.0001);
  const visibleRows = nonZeroRows.length > 0 ? nonZeroRows : mappedRows;

  return visibleRows.sort((left, right) => Math.abs(right.metric.value) - Math.abs(left.metric.value)).slice(0, limit);
};

export const aggregateDrillRowsByDimension = (
  rows: DrillRow[],
  dimensionKey: string,
  limit = 5,
): DimensionContributor[] => {
  const groups = new Map<string, number>();

  for (const row of rows) {
    const label = row.dimensions[dimensionKey] ?? "n/a";
    groups.set(label, (groups.get(label) ?? 0) + row.metric.value);
  }

  return Array.from(groups.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((left, right) => Math.abs(right.value) - Math.abs(left.value))
    .slice(0, limit);
};

export const summarizeAnalysisAnswer = (tree: DecompositionTree, rows: FactRow[]): AnalysisAnswerSummary => {
  return summarizeNodeAnswer(tree, tree.root.id, rows);
};

export const summarizeNodeAnswer = (
  tree: DecompositionTree,
  nodeId: string,
  rows: FactRow[],
): AnalysisAnswerSummary => {
  const node = findNode(tree.root, nodeId) ?? tree.root;
  const branchAbs = node.children.reduce((sum, child) => sum + Math.abs(child.value), 0);
  const rankedBranches = [...node.children]
    .sort((left, right) => Math.abs(right.value) - Math.abs(left.value))
    .map((child) => ({
      label: child.label,
      value: child.value,
      shareOfAbsRoot: safeDivide(Math.abs(child.value), branchAbs),
    }));

  const rootDrillRows = getNodeDrillRows(tree, node.id, rows, 1000);
  const topBrand = aggregateDrillRowsByDimension(rootDrillRows, "GM_BRAND", 1)[0] ?? null;
  const topItem = aggregateDrillRowsByDimension(rootDrillRows, "ITEM_CODE", 1)[0] ?? null;
  const positiveItem =
    rootDrillRows
      .filter((row) => row.metric.value > 0)
      .sort((left, right) => right.metric.value - left.metric.value)[0] ?? null;
  const negativeItem =
    rootDrillRows
      .filter((row) => row.metric.value < 0)
      .sort((left, right) => left.metric.value - right.metric.value)[0] ?? null;

  return {
    nodeLabel: node.label,
    leadBranch: rankedBranches[0] ?? null,
    secondaryBranch: rankedBranches[1] ?? null,
    topBrand,
    topItem,
    topPositiveItem: positiveItem
      ? {
          label: positiveItem.dimensions.ITEM_CODE ?? "n/a",
          value: positiveItem.metric.value,
        }
      : null,
    topNegativeItem: negativeItem
      ? {
          label: negativeItem.dimensions.ITEM_CODE ?? "n/a",
          value: negativeItem.metric.value,
        }
      : null,
  };
};

export const getNodeComparisonSignals = (
  tree: DecompositionTree,
  nodeId: string,
  rows: FactRow[],
  benchmarkRows: FactRow[],
): NodeComparisonSignal => {
  const node = findNode(tree.root, nodeId);
  const metricId = typeof node?.metadata?.metricId === "string" ? node.metadata.metricId : null;
  const metric = metricId ? getMetricDefinition(metricId) : null;

  if (!node || !metricId) {
    return {
      pctChange: null,
      benchmarkPctChange: null,
    };
  }

  const pctChange = evaluateMetricPctChange(metricId, rows);
  const benchmarkPctChange =
    metric?.benchmarkEligible === false ? null : evaluateMetricPctChange(metricId, benchmarkRows);

  return {
    pctChange,
    benchmarkPctChange,
  };
};

export const getMetricAvailability = (
  metricId: string,
  rows: FactRow[],
): MetricAvailability | null => {
  const metric = getMetricDefinition(metricId);
  if (!metric) {
    return null;
  }

  const availableFields = new Set<string>(rows[0] ? Object.keys(rows[0]) : []);
  const referencedFields = Array.from(
    new Set(
      [
        ...(metric.sourceFields ?? []),
        metric.tyField,
        metric.yaField,
        metric.chgField,
      ].filter((field): field is string => Boolean(field)),
    ),
  );

  const missingFields = referencedFields.filter((field) => !availableFields.has(field));
  const hasPctBasis = Boolean(metric.tyField && metric.yaField && availableFields.has(metric.tyField) && availableFields.has(metric.yaField));

  return {
    metricId,
    metricClass: metric.metricClass ?? "change_driver",
    benchmarkEligible: metric.benchmarkEligible ?? false,
    hasPctBasis,
    missingFields,
  };
};
