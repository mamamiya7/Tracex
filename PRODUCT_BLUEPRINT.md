# Tracex Product Blueprint

## Product Definition
Tracex should become a Nielsen-driven analytics workspace for commercial teams, not just a visual decomposition editor. The core job is to let a user start with a business question like `"$ Volume Change vs YA"` or `"Dollar Change vs YA"` and explain the result through a structured decomposition, validate the answer with supporting charts and detail, and export the story for internal or retailer-facing communication.

The Excel system shows that the product is really a combination of:

- Shared slicers and business context
- Guided decomposition and driver exploration
- Diagnostic validation views
- Waterfall explanation views
- Hierarchy comparison views
- Detail table for audit and trust

## Product Principles

### Primary principles
- Start with a business question, not a raw field list.
- Keep filters persistent across all views.
- Make decomposition guided and template-based, not fully freeform by default.
- Always preserve trust through drill-to-detail.
- Separate additive nodes from diagnostic attributes.

### UX principles
- One workspace, many analysis modes.
- Decomposition should feel like the main experience.
- Charts support the decomposition, not compete with it.
- Every headline number should be explainable down to a lower grain.

## Information Architecture

### Global layout
- Left rail: persistent slicers
- Top command bar: metric, view, compare, export
- Main workspace: current selected analysis mode
- Right panel: inspector, formula details, node metadata
- Bottom panel or modal: detailed table / drill-through

### Core views
- `Overview`
- `Decomposition`
- `Driver`
- `Waterfall`
- `Diagnostic`
- `Comparison`
- `Detailed`

## Filter Model

### Global slicers
These should match the Excel experience closely.

- `Category`
- `Markets`
- `Periods`
- `GM_MANUF`
- `GM_FRANCHISE`
- `GM_BRAND`
- `GM_SUB_BRAND`
- `GM_SIZE`
- `New / Disco / Estab`
- `Item`

### Filter behavior
- Multi-select by default
- Search within large lists
- Persistent across views
- Active filter chips visible in the top bar
- `Reset all` action
- Later: saved filter presets

### Hierarchy behavior
- `GM_MANUF > GM_FRANCHISE > GM_BRAND > GM_SUB_BRAND > GM_SIZE > ITEM`
- Lower-level selections constrain the full analysis state
- Each chart and decomposition view should display the current reporting grain

## Data Model

### Base input
Row grain from sample schema:

- `Category`
- `Periods`
- `Markets`
- `GM_MANUF`
- `GM_FRANCHISE`
- `GM_BRAND`
- `GM_SIZE`
- `ITEM_CODE`

### Data layers

#### Layer 1: Fact table
Processed Nielsen-style rows with TY, YA, and preprocessed components.

#### Layer 2: Semantic metric layer
Business-facing metrics derived from raw columns and formulas.

#### Layer 3: Template aggregate layer
Functions that return node-ready decomposition results for the selected filters and analysis template.

## Metric Dictionary

### Headline metrics
These should be selectable as root metrics.

| UI Metric | Source / Formula | Notes |
|---|---|---|
| `$ TY` | `Dollar` | Current dollar sales |
| `$ YA` | `Dollar_YA` | Year-ago dollar sales |
| `$ Chg YA` | `Dollar_Chg_YA` or `Dollar - Dollar_YA` | Preferred headline metric |
| `$ % Chg` | `($ TY - $ YA) / $ YA` | Use formula layer for consistency |
| `Units TY` | `Units` | Current units |
| `Units YA` | `Units_YA` | Year-ago units |
| `Units Chg YA` | `Units - Units_YA` | Derived |
| `Units % Chg` | `Units / Units_YA - 1` | Derived |
| `AUP TY` | `Dollar / Units` | Average unit price |
| `AUP YA` | `Dollar_YA / Units_YA` | Average unit price year ago |
| `AUP Chg YA` | `AUP TY - AUP YA` | Derived |
| `AUP % Chg` | `AUP TY / AUP YA - 1` | Derived |
| `Share` | processed / derived | If available from existing workbook logic |
| `Share Chg` | processed / derived | If available from existing workbook logic |

### Decomposition metrics
These are additive or near-additive metrics suited to tree nodes.

| UI Metric | Source / Formula |
|---|---|
| `Base $ TY` | `Base_Dollar` |
| `Base $ YA` | `Base_Dollar_YA` |
| `Base $ Chg YA` | `Base_Dollar_Chg_YA` |
| `Incr $ TY` | `Incr_Dollar` |
| `Incr $ YA` | `Incr_Dollar_YA` |
| `Incr $ Chg YA` | `Incr_Dollar_Chg_YA` |
| `Base Units TY` | `Base_Units` |
| `Base Units YA` | `Base_Units_YA` |
| `Incr Units TY` | `Incr_Units` |
| `Incr Units YA` | `Incr_Units_YA` |

### Base decomposition metrics
These come from the processed business logic and the formula workbook.

| UI Metric | Source |
|---|---|
| `Baseline - New` | `Baseline___New` |
| `Baseline - Disco` | `Baseline___Disco` |
| `Baseline - Estab` | `Baseline___Estab` |
| `Base Estab Disc` | `Base_Estab_Disc` |
| `Base Estab Turns` | `Base_Estab_Turns` |

### Incremental decomposition metrics
| UI Metric | Source |
|---|---|
| `Incremental - New` | `Incremental___New` |
| `Incremental - Disco` | `Incremental___Disco` |
| `Incremental - Estab` | `Incremental___Estab` |
| `Estab No Merch` | `Estab_No_Merch` |
| `Estab Base Chg` | `Estab_Base_Chg` |
| `Estab Merch Support` | `Estab_Merch_Support` |
| `Estab Lift` | `Estab_Lift` |
| `Estab Disc` | `Estab_Disc` |
| `Estab Effect` | `Estab_Effect` |

### Promo mechanic metrics
| UI Metric | Source |
|---|---|
| `No Promo $` | `No_Promo_Dollar` |
| `Price Decr Only $` | `Price_Decr_Only_Dollar` |
| `Disp Only $` | `Disp_Only_Dollar` |
| `Feat + Disp Only $` | `Feat_and_Disp_Only_Dollar` |
| `Feat + Price Decr $` | `Feat_and_Price_Decr_Dollar` |
| `Disp + Price Decr $` | `Disp_and_Price_Decr_Dollar` |
| `Feat + Disp + Price Decr $` | `Feat_and_Disp_and_Price_Decr_Dollar` |

### Supporting diagnostic metrics
These should mostly appear in cards, tooltips, or inspector panels rather than as main additive nodes.

| UI Metric | Source / Formula |
|---|---|
| `TDP TY` | `Total_Wghtd_Dist_Points__TDP_` |
| `TDP YA` | `Total_Wghtd_Dist_Points__TDP__YA` |
| `TDP % Chg` | derived |
| `$ SPPDP TY` | `Dollar_SPPDP` |
| `$ SPPDP YA` | `Dollar_SPPDP_YA` |
| `$ SPPDP % Chg` | derived |
| `Avg Promo Price TY` | `Any_Promo_Dollar / Any_Promo_Units` |
| `Avg Promo Price YA` | `Any_Promo_Dollar_YA / Any_Promo_Units_YA` |
| `Avg No Promo Price TY` | `No_Promo_Dollar / No_Promo_Units` |
| `Avg No Promo Price YA` | `No_Promo_Dollar_YA / No_Promo_Units_YA` |
| `QM Lift` | formula workbook |
| `QM Support` | formula workbook |

## Formula Dictionary

### Core formulas
These formulas should be implemented as reusable semantic definitions in code.

| Metric | Formula |
|---|---|
| `$ % Chg` | `($ TY - $ YA) / $ YA` |
| `Units Chg YA` | `Units TY - Units YA` |
| `Units % Chg` | `Units TY / Units YA - 1` |
| `AUP TY` | `$ TY / Units TY` |
| `AUP YA` | `$ YA / Units YA` |
| `AUP % Chg` | `AUP TY / AUP YA - 1` |
| `Base % Chg` | `Base $ Chg YA / Base $ YA` |
| `Incr % Chg` | `Incr $ Chg YA / Incr $ YA` |

### Contribution formulas
The Excel workbook uses contribution formulas based on the absolute value of sibling drivers. This is important and should be preserved.

| Contribution | Formula pattern |
|---|---|
| `Contribution to parent` | `node_value / sum(abs(sibling_values))` with sign preserved |
| `Contb Base $` | `Base $ Chg YA / (abs(Base $ Chg YA) + abs(Incr $ Chg YA))` |
| `Contb Incr $` | `Incr $ Chg YA / (abs(Base $ Chg YA) + abs(Incr $ Chg YA))` |
| `Contb Baseline - New` | `Baseline - New / (abs(New)+abs(Disco)+abs(Estab))` |
| `Contb Incremental - New` | `Incremental - New / (abs(New)+abs(Disco)+abs(Estab))` |

### Established branch formulas
| Contribution | Formula |
|---|---|
| `Contb Base Estab Disc` | `Base Estab Disc / (abs(Base Estab Disc)+abs(Base Estab Turns))` |
| `Contb Base Estab Turns` | `Base Estab Turns / (abs(Base Estab Disc)+abs(Base Estab Turns))` |
| `Contb Incr Estab No Merch` | `Estab No Merch / (abs(No Merch)+abs(Base Chg)+abs(Merch Support)+abs(Lift))` |
| `Contb Incr Estab Base Chg` | same denominator |
| `Contb Incr Estab Merch Support` | same denominator |
| `Contb Incr Estab Lift` | same denominator |
| `Contb Incr Estab Disc` | `Estab Disc / (abs(Estab Disc)+abs(Estab Effect))` |
| `Contb Incr Estab Effect` | same denominator |

### Promo mechanic formulas
Use the provided formulas from the workbook for:
- promo-state change values
- promo-state % change
- `QM Lift`
- `QM Support`
- avg promo / no-promo price change

## Decomposition Templates

### Template 1: Base vs Incremental
Purpose: explain total change through the two primary commercial buckets.

Root:
- `$ Chg YA` or `Units Chg YA`

Children:
- `Base`
- `Incremental`

Node metrics:
- value
- % change
- contribution to root

### Template 2: Base Decomposition
Purpose: explain baseline movement.

Root:
- `Base $ Chg YA`

Children:
- `New`
- `Discontinued`
- `Established`

Established children:
- `Base Estab Disc`
- `Base Estab Turns`

### Template 3: Incremental Decomposition
Purpose: explain incremental movement.

Root:
- `Incr $ Chg YA`

Children:
- `New`
- `Discontinued`
- `Established`

Established children:
- `Estab No Merch`
- `Estab Base Chg`
- `Estab Merch Support`
- `Estab Lift`

Lift children:
- `Estab Disc`
- `Estab Effect`

### Template 4: Promo Mechanics
Purpose: explain promo-related change by mechanic.

Root:
- `Promo-related change`

Children:
- `Price Decr Only`
- `Disp Only`
- `Feat Only`
- `Feat + Disp`
- `Feat + Price`
- `Disp + Price`
- `Feat + Disp + Price`

### Template 5: Commercial Drivers
Purpose: the Driver tab style view, where not every branch is additive.

Root:
- `Volume Change`

Related drivers:
- `Share`
- `Units Change`
- `Distribution`
- `Turns`
- `Price`
- `Base Volume Change`
- `Incremental Volume Change`

Supporting cards:
- `Avg Promo Price`
- `Avg No Promo Price`
- `Incremental Turns`
- `Base Turns`
- `QM Lift`
- `QM Support`

## Screen Specifications

### 1. Overview
Purpose:
- orient the user quickly after filter selection

Content:
- top-line metrics
- TY vs YA history
- key movement summaries
- jump links to Decomposition, Waterfall, Diagnostic

### 2. Decomposition
Purpose:
- explain a selected metric through a guided tree

UI:
- vertical branch canvas
- root metric selector
- template selector
- compare selector
- node cards with:
  - value
  - % change
  - contribution
  - optional TY / YA
- right inspector with formulas and metadata
- drill to detail from node

Interaction:
- click to select
- double-click to expand or collapse
- right-click for branch actions
- pan and zoom

### 3. Driver
Purpose:
- surround the central business metric with related mechanics

UI:
- hub-and-spoke or structured card layout
- top center: selected root metric
- related cards around it
- visible relationships and driver groupings

Use:
- quick explanation and storytelling

### 4. Waterfall
Purpose:
- additive explanation from YA to TY

Sections:
- `$ TY vs $ YA`
- `Base vs Incremental`
- `Base decomposition`
- `Incremental decomposition`

### 5. Diagnostic
Purpose:
- analyst validation and pattern reading

Charts:
- hierarchy-level charts
- period comparison charts
- contribution charts
- line or stacked charts for component behavior over time

### 6. Comparison
Purpose:
- compare across hierarchy levels or scenarios

Views:
- manufacturer level `$ vs YA`
- franchise level `$ vs YA`
- brand level `$ vs YA`
- size level `$ vs YA`

Future:
- compare two custom saved scenarios

### 7. Detailed
Purpose:
- trust and audit layer

Features:
- row-level or grouped detail table
- sort
- filter
- export
- drill from selected node

## UI Component Model

### Global components
- `FilterRail`
- `TopCommandBar`
- `ActiveFilterChips`
- `MetricPicker`
- `TemplatePicker`
- `ComparePicker`

### Decomposition components
- `DecompositionCanvas`
- `NodeCard`
- `ConnectorLayer`
- `InspectorPanel`
- `NodeDrillDrawer`

### Cross-view components
- `KpiStrip`
- `HistoricalMiniChart`
- `WaterfallChart`
- `GroupedComparisonChart`
- `DetailTable`

## State Model

### Global state
- filters
- active view
- selected root metric
- selected decomposition template
- compare state
- selected hierarchy level

### Decomposition state
- selected node id
- expanded node ids
- zoom / pan
- inspector mode

### Table state
- active group by
- sorting
- pagination
- visible columns

## Backend / Data Service Needs

### Required services
- filter aggregation service
- metric calculation service
- decomposition template service
- node drill-through service
- comparison service

### Response pattern
For any selected analysis:
- filters in
- metric in
- template in
- compare selection in
- aggregated node tree out
- supporting diagnostics out
- drill rows on demand

## Implementation Roadmap

### Phase 1: Semantic Foundation
- Normalize raw field names into business metric ids
- Implement formula dictionary from `formual for hub.xlsx`
- Define decomposition templates
- Build aggregate calculation helpers

### Phase 2: Global Filter Architecture
- Build persistent slicer rail
- Connect filters to a shared query state
- Add hierarchy-aware filter behavior

### Phase 3: Real Decomposition
- Replace demo node data with derived data from the selected metric and template
- Populate node cards with real values, % change, and contribution
- Add drill-to-detail from node

### Phase 4: Validation Layer
- Build Detailed table
- Add formula visibility in inspector
- Add node-to-row traceability

### Phase 5: Additional Views
- Build Waterfall view
- Build Driver view
- Build Comparison view
- Build Diagnostic view

### Phase 6: Product Polish
- Export current view
- Saved views
- Presentation mode
- Shareable links

## Risks

### Risk 1: Raw field names are messy
Mitigation:
- introduce a metric dictionary and never expose raw field names in the UI

### Risk 2: Additivity assumptions break
Mitigation:
- mark metrics as `additive`, `comparative`, or `diagnostic`
- only additive metrics become branch nodes

### Risk 3: Too much logic lives in the frontend
Mitigation:
- keep formula definitions centralized and typed
- later move heavy aggregation to backend services

### Risk 4: Users lose trust in the numbers
Mitigation:
- ensure every node supports drill-through to supporting detail
- expose formulas in the inspector

## Immediate Next Deliverables

### Deliverable 1
Metric dictionary in code:
- metric ids
- labels
- formulas
- formatters
- additive or diagnostic classification

### Deliverable 2
Template dictionary in code:
- available templates
- root metrics
- child mapping
- contribution rules

### Deliverable 3
Persistent filter rail UX:
- same slicers as Excel
- global state

### Deliverable 4
Decomposition view powered by real data instead of static demo nodes

## Success Criteria
- A user can filter to a Nielsen slice and choose a root metric.
- The app can generate a valid Base vs Incremental decomposition from real data.
- The user can drill into Base or Incremental decomposition with real contribution math.
- The user can verify the numbers in a detailed table.
- The app structure supports Driver, Waterfall, Diagnostic, and Comparison as first-class views.

## Deferred Follow-up

### Metric modeling reminder
- Revisit lower-level TY/YA basis coverage once the next source extract is available.
- Priority missing columns to revisit later:
  - `Baseline___New_YA`
  - `Baseline___Disco_YA`
  - `Baseline___Estab_YA`
  - `Incremental___New_YA`
  - `Incremental___Disco_YA`
  - `Incremental___Estab_YA`
  - `Estab_No_Merch_YA`
  - `Estab_Base_Chg_YA`
  - `Estab_Merch_Support_YA`
  - `Estab_Lift_YA`
  - `Estab_Disc_YA`
  - `Estab_Effect_YA`
- Promo-support columns already approved for future revisit:
  - `Feat_Only_Dollar`
  - `Feat_Only_Dollar_YA`
  - `Feat_Only_Incr_Dollar`
  - `Feat_Only_Incr_Dollar_YA`
  - `Feat_Only_Base_Dollar`
  - `Feat_Only_Base_Dollar_YA`
  - `Any_Promo_Dollar`
  - `Any_Promo_Dollar_YA`
  - `Any_Promo_Units`
  - `Any_Promo_Units_YA`
  - `No_Promo_Units`
  - `No_Promo_Units_YA`
