import { BranchFamilyDefinition } from "@/lib/semantic-types";

export const proofOrder = ["GM_BRAND", "GM_SUB_BRAND", "ITEM_CODE", "rows"] as const;

export const branchFamilyRegistry: Record<string, BranchFamilyDefinition> = {
  base_vs_incremental: {
    id: "base_vs_incremental",
    label: "Base vs Incremental",
    description: "Primary top-line split between structural base movement and promotion-driven movement.",
    lens: "base_vs_incremental",
    parentMetricIds: ["dollar_chg_ya", "units_chg_ya"],
    childMetricIds: ["base_dollar_chg_ya", "incr_dollar_chg_ya"],
    proofOrder: [...proofOrder],
    contextFamilies: ["time_context", "category_context", "competitor_context"],
    preferredTemplates: ["base_vs_incremental"],
  },
  base_commercial: {
    id: "base_commercial",
    label: "Base Commercial Drivers",
    description: "Operational base lens through distribution, velocity, and price style drivers.",
    lens: "base_commercial",
    parentMetricIds: ["base_dollar_chg_ya"],
    childMetricIds: ["base_estab_turns", "base_estab_disc"],
    proofOrder: [...proofOrder],
    contextFamilies: ["time_context", "category_context", "competitor_context"],
    preferredTemplates: ["base_decomposition", "commercial_drivers"],
  },
  base_lifecycle: {
    id: "base_lifecycle",
    label: "Base Lifecycle",
    description: "Lifecycle read of base movement through new, discontinued, and established business.",
    lens: "base_lifecycle",
    parentMetricIds: ["base_dollar_chg_ya"],
    childMetricIds: ["baseline_new", "baseline_disco", "baseline_estab"],
    proofOrder: [...proofOrder],
    contextFamilies: ["time_context", "category_context", "competitor_context"],
    preferredTemplates: ["base_decomposition"],
  },
  incremental_lifecycle: {
    id: "incremental_lifecycle",
    label: "Incremental Lifecycle",
    description: "Lifecycle read of incremental movement through new, disco, and established branches.",
    lens: "incremental_lifecycle",
    parentMetricIds: ["incr_dollar_chg_ya"],
    childMetricIds: ["incremental_new", "incremental_disco", "incremental_estab"],
    proofOrder: [...proofOrder],
    contextFamilies: ["time_context", "category_context", "competitor_context"],
    preferredTemplates: ["incremental_decomposition"],
  },
  incremental_established: {
    id: "incremental_established",
    label: "Incremental Established Drivers",
    description: "Established incremental read through no-merch, base change, support, and lift.",
    lens: "incremental_established",
    parentMetricIds: ["incremental_estab"],
    childMetricIds: ["estab_no_merch", "estab_base_chg", "estab_merch_support", "estab_lift"],
    proofOrder: [...proofOrder],
    contextFamilies: ["time_context", "category_context", "competitor_context"],
    preferredTemplates: ["incremental_decomposition"],
  },
  promo_mechanics: {
    id: "promo_mechanics",
    label: "Promo Mechanics",
    description: "Granular promotion family for feature, display, and price mechanics.",
    lens: "promo_mechanics",
    parentMetricIds: ["incr_dollar_chg_ya", "estab_lift"],
    childMetricIds: [
      "no_promo_incr_dollar_chg",
      "price_decr_only_chg",
      "disp_only_chg",
      "feat_only_dollar_chg",
      "feat_and_disp_only_chg",
      "feat_and_price_decr_chg",
      "disp_and_price_decr_chg",
      "feat_and_disp_and_price_decr_chg",
    ],
    proofOrder: [...proofOrder],
    contextFamilies: ["time_context", "category_context", "competitor_context"],
    preferredTemplates: ["promo_mechanics"],
  },
  commercial_drivers: {
    id: "commercial_drivers",
    label: "Commercial Driver Story",
    description: "Storytelling lens for price, distribution, base, and incremental relationships.",
    lens: "commercial_drivers",
    parentMetricIds: ["dollar_chg_ya", "units_chg_ya"],
    childMetricIds: ["base_dollar_chg_ya", "tdp_ty", "aup_ty", "incr_dollar_chg_ya"],
    proofOrder: [...proofOrder],
    contextFamilies: ["time_context", "category_context", "competitor_context"],
    preferredTemplates: ["commercial_drivers"],
  },
};

const metricToBranchFamilyMap: Record<string, string> = {
  dollar_chg_ya: "base_vs_incremental",
  units_chg_ya: "base_vs_incremental",
  base_dollar_chg_ya: "base_lifecycle",
  incr_dollar_chg_ya: "incremental_lifecycle",
  baseline_new: "base_lifecycle",
  baseline_disco: "base_lifecycle",
  baseline_estab: "base_lifecycle",
  incremental_new: "incremental_lifecycle",
  incremental_disco: "incremental_lifecycle",
  incremental_estab: "incremental_established",
  estab_no_merch: "incremental_established",
  estab_base_chg: "incremental_established",
  estab_merch_support: "incremental_established",
  estab_lift: "promo_mechanics",
};

export const getBranchFamilyDefinition = (familyId: string) => branchFamilyRegistry[familyId];

export const getBranchFamilyForMetric = (metricId: string) => {
  const familyId = metricToBranchFamilyMap[metricId];
  return familyId ? branchFamilyRegistry[familyId] : null;
};

export const branchFamilyList = Object.values(branchFamilyRegistry);
