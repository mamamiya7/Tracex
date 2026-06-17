export interface AnalysisQuestionPreset {
  id: string;
  label: string;
  description: string;
  rootMetricId: string;
  templateId: string;
}

export interface GuidedAction {
  id: string;
  label: string;
  description: string;
  rootMetricId: string;
  templateId: string;
}

export const analysisQuestionPresets: AnalysisQuestionPreset[] = [
  {
    id: "why_sales_change",
    label: "Why is sales changing?",
    description: "Start with the top-line change, then split into base and incremental movement.",
    rootMetricId: "dollar_chg_ya",
    templateId: "base_vs_incremental",
  },
  {
    id: "what_explains_base",
    label: "What explains base?",
    description: "Break baseline change into new, discontinued, and established components.",
    rootMetricId: "base_dollar_chg_ya",
    templateId: "base_decomposition",
  },
  {
    id: "what_explains_incremental",
    label: "What explains incremental?",
    description: "Break incremental change into established, new, and discontinued mechanics.",
    rootMetricId: "incr_dollar_chg_ya",
    templateId: "incremental_decomposition",
  },
  {
    id: "which_promo_mechanics",
    label: "Which promo mechanics matter?",
    description: "Jump straight into feature, display, and price-decrease mechanics.",
    rootMetricId: "incr_dollar_chg_ya",
    templateId: "promo_mechanics",
  },
  {
    id: "what_is_driving_volume",
    label: "What is driving volume?",
    description: "Use the commercial-driver lens to read price, distribution, and incremental movement together.",
    rootMetricId: "units_chg_ya",
    templateId: "commercial_drivers",
  },
];

export const getGuidedActionsForMetric = (metricId: string | null): GuidedAction[] => {
  if (!metricId) {
    return [];
  }

  if (metricId === "dollar_chg_ya" || metricId === "units_chg_ya") {
    return [
      {
        id: "open-base-vs-incremental",
        label: "Open Base vs Incremental",
        description: "Split the top-line movement into the two broad commercial buckets.",
        rootMetricId: "dollar_chg_ya",
        templateId: "base_vs_incremental",
      },
      {
        id: "open-commercial-drivers",
        label: "Open Commercial Drivers",
        description: "Read the change through price, distribution, and merchandising signals.",
        rootMetricId: "units_chg_ya",
        templateId: "commercial_drivers",
      },
    ];
  }

  if (
    metricId === "base_dollar_chg_ya" ||
    metricId === "baseline_new" ||
    metricId === "baseline_disco" ||
    metricId === "baseline_estab" ||
    metricId === "base_estab_disc" ||
    metricId === "base_estab_turns"
  ) {
    return [
      {
        id: "open-base-decomposition",
        label: "Open Base Decomposition",
        description: "Stay in the base lens and inspect new, disco, and established performance.",
        rootMetricId: "base_dollar_chg_ya",
        templateId: "base_decomposition",
      },
      {
        id: "return-topline",
        label: "Return to top-line view",
        description: "Step back up to see how base compares against incremental.",
        rootMetricId: "dollar_chg_ya",
        templateId: "base_vs_incremental",
      },
    ];
  }

  if (
    metricId === "incr_dollar_chg_ya" ||
    metricId === "incremental_new" ||
    metricId === "incremental_disco" ||
    metricId === "incremental_estab" ||
    metricId === "estab_no_merch" ||
    metricId === "estab_base_chg" ||
    metricId === "estab_merch_support" ||
    metricId === "estab_lift" ||
    metricId === "estab_disc" ||
    metricId === "estab_effect"
  ) {
    return [
      {
        id: "open-incremental-decomposition",
        label: "Open Incremental Decomposition",
        description: "Trace the incremental story through established, new, and discontinued drivers.",
        rootMetricId: "incr_dollar_chg_ya",
        templateId: "incremental_decomposition",
      },
      {
        id: "open-promo-mechanics",
        label: "Open Promo Mechanics",
        description: "Check whether the issue is feature, display, or price-related.",
        rootMetricId: "incr_dollar_chg_ya",
        templateId: "promo_mechanics",
      },
    ];
  }

  if (
    metricId === "price_decr_only_dollar" ||
    metricId === "disp_only_dollar" ||
    metricId === "feat_only_dollar_chg" ||
    metricId === "feat_and_disp_only_dollar" ||
    metricId === "feat_and_price_decr_dollar" ||
    metricId === "disp_and_price_decr_dollar" ||
    metricId === "feat_and_disp_and_price_decr_dollar"
  ) {
    return [
      {
        id: "stay-in-promo-mechanics",
        label: "Stay in Promo Mechanics",
        description: "Keep comparing the mechanic mix inside the promotional branch.",
        rootMetricId: "incr_dollar_chg_ya",
        templateId: "promo_mechanics",
      },
      {
        id: "step-back-incremental",
        label: "Step back to Incremental",
        description: "Return to the broader incremental decomposition before drilling further.",
        rootMetricId: "incr_dollar_chg_ya",
        templateId: "incremental_decomposition",
      },
    ];
  }

  return [
    {
      id: "return-topline-default",
      label: "Return to top-line view",
      description: "Step back up and reframe the question at the top-line level.",
      rootMetricId: "dollar_chg_ya",
      templateId: "base_vs_incremental",
    },
  ];
};
