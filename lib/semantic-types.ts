export type ViewMode =
  | "overview"
  | "decomposition"
  | "driver"
  | "waterfall"
  | "diagnostic"
  | "comparison"
  | "detailed";

export type MetricFormat = "currency" | "number" | "percent" | "ratio" | "text";

export type MetricKind = "headline" | "decomposition" | "diagnostic" | "supporting";

export type MetricBehavior = "additive" | "comparative" | "diagnostic";

export type AggregationOp = "sum" | "average" | "ratio" | "formula";

export type MetricClass = "level" | "change_driver";

export type MetricFamily =
  | "topline"
  | "base"
  | "incremental"
  | "lifecycle"
  | "promo_mechanics"
  | "commercial_drivers"
  | "pricing"
  | "distribution"
  | "time_context"
  | "category_context"
  | "competitor_context"
  | "supporting";

export type MetricAvailabilityStatus = "supported" | "partial" | "blocked";

export type ContributionRuleType = "signed_share_of_abs_sum" | "none";

export type NodeIntent = "root" | "branch" | "leaf" | "attribute";

export type BranchLens =
  | "base_vs_incremental"
  | "base_commercial"
  | "base_lifecycle"
  | "incremental_lifecycle"
  | "incremental_established"
  | "promo_mechanics"
  | "commercial_drivers"
  | "time_context"
  | "category_context"
  | "competitor_context";

export type ContextFamily = "time_context" | "category_context" | "competitor_context";

export type DrillDimension =
  | "GM_MANUF"
  | "GM_FRANCHISE"
  | "GM_BRAND"
  | "GM_SUB_BRAND"
  | "GM_SIZE"
  | "ITEM_CODE"
  | "rows";

export type HelperTileKind =
  | "best_drill_path"
  | "best_driver_explanation"
  | "period_context"
  | "category_context"
  | "competitor_context"
  | "brand_proof"
  | "sub_brand_proof"
  | "sku_proof";

export interface FilterDefinition {
  id: string;
  label: string;
  field: string;
  supportsMultiSelect: boolean;
  searchable: boolean;
  hierarchyOrder?: number;
}

export interface MetricFormulaDefinition {
  expression: string;
  dependsOn: string[];
  notes?: string;
}

export interface MetricDefinition {
  id: string;
  label: string;
  description: string;
  kind: MetricKind;
  metricClass?: MetricClass;
  family?: MetricFamily;
  availability?: MetricAvailabilityStatus;
  behavior: MetricBehavior;
  format: MetricFormat;
  aggregation: AggregationOp;
  sourceFields?: string[];
  tyField?: string;
  yaField?: string;
  chgField?: string;
  pctMetricId?: string;
  benchmarkEligible?: boolean;
  missingColumns?: string[];
  formula?: MetricFormulaDefinition;
  views: ViewMode[];
  tags?: string[];
}

export interface ContributionRuleDefinition {
  type: ContributionRuleType;
  denominatorMetricIds?: string[];
  notes?: string;
}

export interface TemplateNodeDefinition {
  id: string;
  label: string;
  metricId: string;
  intent: NodeIntent;
  children?: TemplateNodeDefinition[];
  supportingMetricIds?: string[];
  contributionRule?: ContributionRuleDefinition;
}

export interface DecompositionTemplateDefinition {
  id: string;
  label: string;
  description: string;
  rootMetricIds: string[];
  defaultRootMetricId: string;
  applicableViews: ViewMode[];
  tree: TemplateNodeDefinition;
}

export interface MetricRegistryEntry extends MetricDefinition {
  metricClass: MetricClass;
  family: MetricFamily;
  availability: MetricAvailabilityStatus;
  benchmarkEligible: boolean;
  hasPctBasis: boolean;
  missingColumns: string[];
}

export interface BranchFamilyDefinition {
  id: string;
  label: string;
  description: string;
  lens: BranchLens;
  parentMetricIds: string[];
  childMetricIds: string[];
  proofOrder: DrillDimension[];
  contextFamilies: ContextFamily[];
  preferredTemplates: string[];
}

export interface TimeContextPoint {
  periodKey: string;
  label: string;
  value: number;
  pctChange: number | null;
}

export interface TimeContextSnapshot {
  metricId: string;
  points: TimeContextPoint[];
  trendDirection: "up" | "down" | "mixed" | "flat";
  persistenceScore: number;
  isPersistent: boolean;
}

export interface CategoryContextSnapshot {
  metricId: string;
  selectedValue: number;
  selectedPctChange: number | null;
  categoryValue: number;
  categoryPctChange: number | null;
  gapToCategory: number | null;
  status: "leading" | "lagging" | "in_line" | "unknown";
}

export interface CompetitorContextEntity {
  label: string;
  value: number;
  pctChange: number | null;
}

export interface CompetitorContextSnapshot {
  metricId: string;
  selectedEntity: string;
  selectedValue: number;
  selectedPctChange: number | null;
  rankByValue: number;
  rankByPctChange: number | null;
  peers: CompetitorContextEntity[];
  status: "gaining" | "losing" | "mixed" | "unknown";
}

export interface DecompositionNodeContract {
  nodeId: string;
  metricId: string;
  label: string;
  metricClass: MetricClass;
  availability: MetricAvailabilityStatus;
  value: number;
  pctChange: number | null;
  categoryPctChange: number | null;
  parentContribution: number | null;
  missingColumns: string[];
}

export interface HelperTileContract {
  id: string;
  kind: HelperTileKind;
  title: string;
  description: string;
  targetMetricId?: string;
  targetView?: ViewMode | "brand_proof" | "sub_brand_proof" | "sku_proof";
  score: number;
  supportingSignals: Record<string, number | string | null>;
}
