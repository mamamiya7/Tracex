import { DecompositionTemplateDefinition } from "@/lib/semantic-types";

const signedShareRule = {
  type: "signed_share_of_abs_sum" as const,
};

export const decompositionTemplates: Record<string, DecompositionTemplateDefinition> = {
  base_vs_incremental: {
    id: "base_vs_incremental",
    label: "Base vs Incremental",
    description: "Explains the top-line change through base and incremental movement.",
    rootMetricIds: ["dollar_chg_ya", "units_chg_ya"],
    defaultRootMetricId: "dollar_chg_ya",
    applicableViews: ["decomposition", "waterfall"],
    tree: {
      id: "root",
      label: "$ Chg YA",
      metricId: "dollar_chg_ya",
      intent: "root",
      children: [
        {
          id: "base",
          label: "Base",
          metricId: "base_dollar_chg_ya",
          intent: "branch",
          contributionRule: signedShareRule,
        },
        {
          id: "incremental",
          label: "Incremental",
          metricId: "incr_dollar_chg_ya",
          intent: "branch",
          contributionRule: signedShareRule,
        },
      ],
    },
  },
  base_decomposition: {
    id: "base_decomposition",
    label: "Base Decomposition",
    description: "Explains baseline change through new, discontinued, and established components.",
    rootMetricIds: ["base_dollar_chg_ya"],
    defaultRootMetricId: "base_dollar_chg_ya",
    applicableViews: ["decomposition", "waterfall", "driver"],
    tree: {
      id: "base_root",
      label: "Base $ Chg YA",
      metricId: "base_dollar_chg_ya",
      intent: "root",
      children: [
        {
          id: "baseline_new",
          label: "New",
          metricId: "baseline_new",
          intent: "leaf",
          contributionRule: signedShareRule,
        },
        {
          id: "baseline_disco",
          label: "Discontinued",
          metricId: "baseline_disco",
          intent: "leaf",
          contributionRule: signedShareRule,
        },
        {
          id: "baseline_estab",
          label: "Established",
          metricId: "baseline_estab",
          intent: "branch",
          contributionRule: signedShareRule,
          children: [
            {
              id: "base_estab_disc",
              label: "Discount",
              metricId: "base_estab_disc",
              intent: "leaf",
              contributionRule: signedShareRule,
            },
            {
              id: "base_estab_turns",
              label: "Turns",
              metricId: "base_estab_turns",
              intent: "leaf",
              contributionRule: signedShareRule,
            },
          ],
        },
      ],
    },
  },
  incremental_decomposition: {
    id: "incremental_decomposition",
    label: "Incremental Decomposition",
    description: "Explains incremental change through new, disco, and established mechanics.",
    rootMetricIds: ["incr_dollar_chg_ya"],
    defaultRootMetricId: "incr_dollar_chg_ya",
    applicableViews: ["decomposition", "waterfall", "driver"],
    tree: {
      id: "incr_root",
      label: "Incr $ Chg YA",
      metricId: "incr_dollar_chg_ya",
      intent: "root",
      children: [
        {
          id: "incremental_new",
          label: "New",
          metricId: "incremental_new",
          intent: "leaf",
          contributionRule: signedShareRule,
        },
        {
          id: "incremental_disco",
          label: "Discontinued",
          metricId: "incremental_disco",
          intent: "leaf",
          contributionRule: signedShareRule,
        },
        {
          id: "incremental_estab",
          label: "Established",
          metricId: "incremental_estab",
          intent: "branch",
          contributionRule: signedShareRule,
          children: [
            {
              id: "estab_no_merch",
              label: "No Merch",
              metricId: "estab_no_merch",
              intent: "leaf",
              contributionRule: signedShareRule,
            },
            {
              id: "estab_base_chg",
              label: "Base Chg",
              metricId: "estab_base_chg",
              intent: "leaf",
              contributionRule: signedShareRule,
            },
            {
              id: "estab_merch_support",
              label: "Merch Support",
              metricId: "estab_merch_support",
              intent: "leaf",
              contributionRule: signedShareRule,
            },
            {
              id: "estab_lift",
              label: "Lift",
              metricId: "estab_lift",
              intent: "branch",
              contributionRule: signedShareRule,
              children: [
                {
                  id: "estab_disc",
                  label: "Discount",
                  metricId: "estab_disc",
                  intent: "leaf",
                  contributionRule: signedShareRule,
                },
                {
                  id: "estab_effect",
                  label: "Effectiveness",
                  metricId: "estab_effect",
                  intent: "leaf",
                  contributionRule: signedShareRule,
                },
              ],
            },
          ],
        },
      ],
    },
  },
  promo_mechanics: {
    id: "promo_mechanics",
    label: "Promo Mechanics",
    description: "Explains promotional change through individual mechanics.",
    rootMetricIds: ["incr_dollar_chg_ya", "dollar_chg_ya"],
    defaultRootMetricId: "incr_dollar_chg_ya",
    applicableViews: ["decomposition", "driver"],
    tree: {
      id: "promo_root",
      label: "Promo Mechanics",
      metricId: "incr_dollar_chg_ya",
      intent: "root",
      children: [
        { id: "no_promo", label: "No Promo", metricId: "no_promo_incr_dollar_chg", intent: "leaf" },
        { id: "price_decr_only", label: "Price Decr Only", metricId: "price_decr_only_chg", intent: "leaf" },
        { id: "disp_only", label: "Disp Only", metricId: "disp_only_chg", intent: "leaf" },
        { id: "feat_only", label: "Feat Only", metricId: "feat_only_dollar_chg", intent: "leaf" },
        { id: "feat_disp_only", label: "Feat + Disp", metricId: "feat_and_disp_only_chg", intent: "leaf" },
        { id: "feat_price", label: "Feat + Price", metricId: "feat_and_price_decr_chg", intent: "leaf" },
        { id: "disp_price", label: "Disp + Price", metricId: "disp_and_price_decr_chg", intent: "leaf" },
        {
          id: "feat_disp_price",
          label: "Feat + Disp + Price",
          metricId: "feat_and_disp_and_price_decr_chg",
          intent: "leaf",
        },
      ],
    },
  },
  commercial_drivers: {
    id: "commercial_drivers",
    label: "Commercial Drivers",
    description: "Surrounds the root metric with driver and diagnostic cards used in storytelling.",
    rootMetricIds: ["units_chg_ya", "dollar_chg_ya"],
    defaultRootMetricId: "units_chg_ya",
    applicableViews: ["driver"],
    tree: {
      id: "driver_root",
      label: "Volume Change",
      metricId: "units_chg_ya",
      intent: "root",
      supportingMetricIds: ["dollar_pct_chg"],
      children: [
        {
          id: "driver_base",
          label: "Base Volume Change",
          metricId: "base_dollar_chg_ya",
          intent: "branch",
          supportingMetricIds: ["base_estab_turns", "avg_no_promo_price_ty"],
        },
        {
          id: "driver_distribution",
          label: "Distribution",
          metricId: "tdp_ty",
          intent: "attribute",
          supportingMetricIds: ["tdp_pct_chg", "dollar_sppdp_ty"],
        },
        {
          id: "driver_price",
          label: "Price",
          metricId: "aup_ty",
          intent: "attribute",
          supportingMetricIds: ["aup_ya", "aup_pct_chg", "avg_promo_price_ty", "avg_no_promo_price_ty"],
        },
        {
          id: "driver_incremental",
          label: "Incremental Volume Change",
          metricId: "incr_dollar_chg_ya",
          intent: "branch",
          supportingMetricIds: ["qm_lift_pct", "qm_support_pct", "avg_promo_price_ty"],
        },
      ],
    },
  },
};

export const decompositionTemplateList = Object.values(decompositionTemplates);

export const getDecompositionTemplate = (templateId: string) => decompositionTemplates[templateId];
