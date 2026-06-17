# Tracex Data Model Spec

## Purpose

This spec defines the minimum product-led data model required for Tracex to support:

- top-down decomposition from root sales movement
- family-aware branching
- helper-tile guidance
- Brand, Sub-brand, and SKU proof
- time, category, and competitor context
- honest metric availability for `level metrics` and `change drivers`

The goal is not a large warehouse-first model. The goal is a tight analytics model that directly supports the current Tracex canvas and drill workflow.

## Core Design Principles

- Use one fact grain and derive everything else from it.
- Separate raw fields from business-facing metrics.
- Model `level metrics` and `change drivers` differently.
- Treat time, category, and competitor as context families, not as ad hoc UI filters.
- Make every canvas node reproducible from a metric definition plus a filtered scope.

## Analytical Outcome

The model should let an analyst answer:

1. What changed?
2. Was it Base or Incremental?
3. Which family likely explains it next?
4. Is the issue persistent across periods?
5. Is the issue internal, category-wide, or competitive?
6. Which Brand, Sub-brand, or SKU proves it?

## Layer 1: Fact Layer

### Primary Fact Table

Table name:
- `fact_pos_sales`

Grain:
- one row per:
  - `period`
  - `market`
  - `category`
  - `manufacturer`
  - `franchise`
  - `brand`
  - `sub_brand`
  - `size`
  - `item`

Recommended required dimensions:
- `period_id`
- `period_type`
- `market_id`
- `category_id`
- `manufacturer_id`
- `franchise_id`
- `brand_id`
- `sub_brand_id`
- `size_id`
- `item_id`

Recommended required descriptive fields:
- `period_label`
- `market_name`
- `category_name`
- `manufacturer_name`
- `franchise_name`
- `brand_name`
- `sub_brand_name`
- `size_name`
- `item_code`
- `item_label`

Recommended required measures already supported or expected:
- `dollar_ty`
- `dollar_ya`
- `units_ty`
- `units_ya`
- `base_dollar_ty`
- `base_dollar_ya`
- `incr_dollar_ty`
- `incr_dollar_ya`
- `base_units_ty`
- `base_units_ya`
- `incr_units_ty`
- `incr_units_ya`
- `tdp_ty`
- `tdp_ya`
- `sppdp_ty`
- `sppdp_ya`

Promo mechanic fields where available:
- `price_decr_only_dollar_ty`
- `price_decr_only_dollar_ya`
- `disp_only_dollar_ty`
- `disp_only_dollar_ya`
- `feat_only_dollar_ty`
- `feat_only_dollar_ya`
- `feat_disp_only_dollar_ty`
- `feat_disp_only_dollar_ya`
- `feat_price_dollar_ty`
- `feat_price_dollar_ya`
- `disp_price_dollar_ty`
- `disp_price_dollar_ya`
- `feat_disp_price_dollar_ty`
- `feat_disp_price_dollar_ya`

Incremental promo mechanic fields where available:
- `price_decr_only_incr_dollar_ty`
- `price_decr_only_incr_dollar_ya`
- `disp_only_incr_dollar_ty`
- `disp_only_incr_dollar_ya`
- `feat_only_incr_dollar_ty`
- `feat_only_incr_dollar_ya`
- `feat_disp_only_incr_dollar_ty`
- `feat_disp_only_incr_dollar_ya`
- `feat_price_incr_dollar_ty`
- `feat_price_incr_dollar_ya`
- `disp_price_incr_dollar_ty`
- `disp_price_incr_dollar_ya`
- `feat_disp_price_incr_dollar_ty`
- `feat_disp_price_incr_dollar_ya`
- `no_promo_incr_dollar_ty`
- `no_promo_incr_dollar_ya`

Lifecycle or established-driver fields where currently present as changes:
- `baseline_new_chg`
- `baseline_disco_chg`
- `baseline_estab_chg`
- `base_estab_disc_chg`
- `base_estab_turns_chg`
- `incremental_new_chg`
- `incremental_disco_chg`
- `incremental_estab_chg`
- `estab_no_merch_chg`
- `estab_base_chg`
- `estab_merch_support_chg`
- `estab_lift_chg`
- `estab_disc_chg`
- `estab_effect_chg`

### Period Dimension

Table name:
- `dim_period`

Purpose:
- normalize period labels and allow time-context expansion

Required columns:
- `period_id`
- `period_label`
- `period_type`
- `sort_order`
- `relative_span`
- `comparison_family`

Examples:
- `QTD`
- `CYTD`
- `FYTD`
- `L13 Weeks`
- `L26 Weeks`
- `L52 Weeks`

### Hierarchy Dimensions

These can be physical tables or semantic lookup maps.

Recommended:
- `dim_category`
- `dim_market`
- `dim_manufacturer`
- `dim_franchise`
- `dim_brand`
- `dim_sub_brand`
- `dim_size`
- `dim_item`

## Layer 2: Semantic Metric Layer

### Table Or Registry

Object name:
- `metric_registry`

Each metric definition should contain:
- `id`
- `label`
- `family`
- `metric_class`
- `unit`
- `ty_field`
- `ya_field`
- `chg_field`
- `pct_metric_id`
- `benchmark_eligible`
- `availability`
- `missing_columns`
- `notes`

### Metric Classes

#### Level Metric

Definition:
- has a meaningful TY and YA basis
- can support:
  - `value`
  - `vs YA`
  - `category context`
  - `parent contribution`

Examples:
- `$`
- `Units`
- `Base $`
- `Incr $`
- `Avg Price`
- promo tactic TY/YA branches where both levels exist

#### Change Driver

Definition:
- explains parent movement
- may only support:
  - `change`
  - `parent contribution`
  - sometimes category comparison if same branch exists in benchmark scope

Examples:
- `Baseline New`
- `Baseline Disco`
- `Estab Lift`
- `Estab Merch Support`
- `Estab No Merch`

Rule:
- do not compute `% vs YA` unless a defensible denominator exists in source data or workbook logic

### Metric Families

#### Top-Line Family

- `dollar_change`
- `unit_change`
- `base_dollar_change`
- `incr_dollar_change`

#### Base Family

Two valid lenses:

- commercial:
  - `distribution_effect`
  - `velocity_effect`
  - `price_effect`
  - optional `unexplained`
- lifecycle:
  - `baseline_new`
  - `baseline_disco`
  - `baseline_estab`

#### Incremental Family

- `incremental_new`
- `incremental_disco`
- `incremental_estab`

Within established incremental:
- `estab_no_merch`
- `estab_base_chg`
- `estab_merch_support`
- `estab_lift`

#### Promo Mechanics Family

- `price_decr_only_chg`
- `disp_only_chg`
- `feat_only_chg`
- `feat_disp_only_chg`
- `feat_price_chg`
- `disp_price_chg`
- `feat_disp_price_chg`
- `no_promo_incr_chg`

#### Context Families

These are not decomposition branches by default. They are analysis overlays:

- `time_context`
- `category_context`
- `competitor_context`

## Layer 3: Family-Aware Branch Model

### Table Or Registry

Object name:
- `branch_family_registry`

Each family should define:
- `family_id`
- `parent_metric_id`
- `child_metric_ids`
- `lens`
- `default_order`
- `context_actions`
- `proof_order`

### Default Branch Sequence

Preferred root-cause sequence:

1. top-line root metric
2. `Base vs Incremental`
3. strongest family-aware branch
4. Brand proof
5. Sub-brand proof
6. SKU proof
7. detailed rows only when needed

### Family-Aware Behavior

If selected branch is `Base`:
- prefer:
  - `Distribution`
  - `Velocity`
  - `Price`
or lifecycle if that is the chosen lens

If selected branch is `Incremental`:
- prefer:
  - `Established`
  - then `No Merch`, `Base Change`, `Merch Support`, `Lift`
  - then Promo Mechanics

If selected branch is materially negative:
- also expose:
  - `Check period persistence`
  - `Check category context`
  - `Check competitor pressure`

## Layer 4: Context Model

### Time Context

Purpose:
- determine whether a branch is a short-term shock or persistent weakness

Recommended output object:
- `time_context_snapshot`

Fields:
- `metric_id`
- `branch_id`
- `period_values`
- `period_pct_values`
- `trend_direction`
- `persistence_flag`

### Category Context

Purpose:
- compare selected business against category behavior in the same market/period scope

Recommended rule:
- hold category, market, and period filters
- clear owned hierarchy filters:
  - manufacturer
  - franchise
  - brand
  - sub_brand
  - size
  - item

Recommended output object:
- `category_context_snapshot`

Fields:
- `metric_id`
- `selected_value`
- `selected_pct`
- `category_value`
- `category_pct`
- `gap_to_category`
- `status`

### Competitor Context

Purpose:
- identify whether competitors are gaining where the selected business weakens

Recommended output object:
- `competitor_context_snapshot`

Fields:
- `metric_id`
- `selected_entity`
- `peer_entities`
- `share_rank`
- `value_rank`
- `pct_rank`
- `gain_loss_flags`

Recommended peer levels:
- manufacturer
- brand
- sub_brand

## Layer 5: Analysis Output Layer

### Decomposition Node Contract

Every canvas node should resolve to:
- `node_id`
- `metric_id`
- `label`
- `metric_class`
- `value`
- `vs_ya`
- `category_pct`
- `parent_contribution`
- `availability`
- `missing_columns`
- `children`

Rules:
- `level metrics` may show all signals
- `change drivers` show `value` and `parent contribution`, with `n/a` for unsupported percentages

### Helper Tile Contract

Every helper tile should resolve to:
- `tile_id`
- `kind`
- `title`
- `description`
- `target_metric_id`
- `target_view`
- `score`
- `supporting_signals`

Recommended helper tile kinds:
- `best_drill_path`
- `best_driver_explanation`
- `period_context`
- `category_context`
- `competitor_context`
- `brand_proof`
- `sub_brand_proof`
- `sku_proof`

### Drill Contract

Every selected node should be drillable by:
- Brand
- Sub-brand
- SKU
- rows

Grouped drill output should include:
- contributor value
- contribution share
- percent change when valid
- benchmark gap when valid

## Required Ranking Inputs For Helper Tiles

To rank probable next causes, the model should expose:
- absolute contribution share
- signed parent contribution
- percent change magnitude
- category gap
- competitor gap
- persistence score across periods
- metric class
- family affinity

Recommended rank preference:
- first prefer a strong `level metric` when a clean drill path exists
- then prefer the strongest `change driver` explanation
- then offer context-expansion actions when movement is negative, unusual, or unresolved

## Minimum Physical Models To Build Next

If we keep this practical, the next build should create or formalize:

1. `fact_pos_sales`
2. `dim_period`
3. `metric_registry`
4. `branch_family_registry`
5. `category_context_snapshot` logic
6. `competitor_context_snapshot` logic
7. `time_context_snapshot` logic

## Known Gaps

These still need either extra columns or workbook-backed formulas:

- deeper lifecycle TY/YA bases
- established-driver TY/YA bases
- Quality Merchandising families when feature/display support fields are absent
- Avg Promo Price and Avg No Promo Price when promo and no-promo unit bases are absent
- any optional `Unexplained` branch until the due-to reconciliation model is formalized

## Phased Implementation

### Phase 1

- formalize `fact_pos_sales`
- formalize `metric_registry`
- formalize `branch_family_registry`
- keep current canvas on this model

### Phase 2

- add time-context snapshots
- add category-context snapshots
- add competitor-context snapshots
- connect helper tiles to these families

### Phase 3

- formalize due-to model
- add optional `Unexplained`
- expand lifecycle and established-driver coverage when better denominators arrive

## Recommendation

Build the model in this order:

1. semantic metric registry
2. branch family registry
3. context snapshot logic
4. helper-tile ranking inputs
5. due-to and unexplained modeling

That gives Tracex the strongest next jump in analyst usefulness without overbuilding the warehouse.
