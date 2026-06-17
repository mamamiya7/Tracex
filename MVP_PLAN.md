# Sales Decomposition Tree MVP Plan

## Goal
Build a web-based analytics MVP centered on a Bedrock-style Sales Decomposition Tree that users can edit, compare, import, and export locally. The product should be strong enough for internal demos, stakeholder walkthroughs, and early pilot usage with real data.

## MVP Outcome
At the end of this MVP, a user should be able to:

- Open a dashboard with a default decomposition tree.
- Edit node labels, values, and formulas.
- Add, delete, and reorder nodes in a hierarchical tree.
- See parent values recalculate automatically from child nodes.
- Compare two trees side by side.
- Import tree data from CSV or JSON.
- Export the tree view as a presentation-ready PNG.
- Persist work locally between sessions.

## Product Scope

### In Scope
- Single-product or single-metric decomposition tree experience.
- Tree types: root, base, incremental, driver, subdriver.
- Bottom-up aggregation logic.
- Inline editing for node label, value, unit, and formula text.
- Drag-and-drop reordering and moving within the tree.
- Side-by-side comparison for two scenarios, periods, or markets.
- Manual data entry and file upload.
- Lightweight summary charts beside the tree.
- Clean web UI using Tailwind and shadcn/ui.
- Local persistence using browser storage.

### Out of Scope for MVP
- Multi-user collaboration.
- Permissions and admin roles.
- Full ontology modeling.
- Workflow orchestration or approvals.
- Advanced formula engine dependency graphs.
- Cloud persistence and auth.
- ERP / Nielsen / POS source integrations.
- Audit logs and enterprise governance features.

## Proposed Stack
- Framework: Next.js 15 with App Router and TypeScript
- Styling: Tailwind CSS
- UI primitives: shadcn/ui
- Tree interaction: react-arborist
- State management: Zustand
- Export: html2canvas
- Charts: Recharts
- Persistence: localStorage initially, Supabase later

## Core Data Model

### Tree
- `id`
- `name`
- `scenario`
- `createdAt`
- `updatedAt`
- `root`

### Node
- `id`
- `label`
- `value`
- `unit`
- `formula`
- `type`
- `color`
- `editable`
- `metadata`
- `children`

## User Flows

### Flow 1: Explore Default Tree
1. User opens `/dashboard`.
2. App loads a seeded default tree for "Total Dollar Sales".
3. User expands and collapses nodes to inspect decomposition.

### Flow 2: Edit Tree
1. User clicks a node.
2. User updates label, value, or formula.
3. Store recalculates all affected parent values.
4. Updated values render immediately.

### Flow 3: Restructure Tree
1. User adds a child node or deletes a node.
2. User drags a node to reorder or move it under another parent.
3. Tree recalculates and persists changes locally.

### Flow 4: Compare Scenarios
1. User selects a second tree or scenario.
2. App renders both trees side by side.
3. Supporting chart shows absolute or percent differences.

### Flow 5: Import and Export
1. User uploads CSV or JSON.
2. App parses and maps rows into a tree structure.
3. User exports current tree panel as PNG for slides or reporting.

## Delivery Phases

### Phase 1: Foundation
Deliver the scaffold and baseline product shell.

- Initialize Next.js app with Tailwind and TypeScript.
- Install and configure shadcn/ui.
- Define shared TypeScript models in `lib/types.ts`.
- Create sample seed data matching a Bedrock-style sales tree.
- Set up Zustand store for tree state and active comparison state.

### Phase 2: Core Tree Experience
Deliver the main interaction loop.

- Build `DecompositionTree` using `react-arborist`.
- Support expand/collapse, inline editing, and row styling.
- Implement bottom-up value recalculation.
- Add node create, delete, and move actions.
- Add local persistence and hydration.

### Phase 3: Dashboard
Deliver the stakeholder-facing screen.

- Create `/dashboard` page.
- Add header, scenario selectors, action bar, and two-column layout.
- Render primary tree and comparison tree.
- Add summary cards or charts for key totals and differences.

### Phase 4: Data IO
Deliver practical usability features.

- Add CSV and JSON upload.
- Build parsing and validation helpers.
- Convert imported rows into a valid tree structure.
- Add export-to-PNG for each tree panel.

### Phase 5: Hardening
Make the MVP demo-safe and easier to extend.

- Add error states and empty states.
- Add basic form validation and numeric formatting.
- Test drag/drop edge cases and persistence.
- Improve accessibility and responsive behavior.

## Suggested File Structure

```text
app/
  dashboard/
    page.tsx
  layout.tsx
  page.tsx
components/
  decomposition/
    DecompositionTree.tsx
    NodeRenderer.tsx
    TreeToolbar.tsx
    ComparePanel.tsx
    SummaryCharts.tsx
  ui/
lib/
  types.ts
  seed.ts
  calculations.ts
  importers.ts
  exporters.ts
store/
  useDecompositionStore.ts
```

## Implementation Backlog

### Must Have
- Project scaffold
- Shared types
- Seeded sample tree
- Zustand store with tree actions
- Tree renderer with drag/drop
- Node editor
- Recalculation logic
- Dashboard page
- Comparison mode
- Local persistence
- CSV/JSON import
- PNG export

### Should Have
- Summary bar chart
- Scenario rename
- Node color coding by type
- Validation messages for bad imports
- Mobile-safe read-only layout

### Nice to Have
- Formula evaluation engine
- Undo/redo
- Saved scenarios
- Supabase persistence
- Change history

## Technical Decisions

### State Strategy
Use Zustand for a single client-side source of truth. Keep tree mutation functions in the store so recalculation and persistence happen consistently after every action.

### Calculation Strategy
Use bottom-up aggregation. Leaf nodes retain direct values. Parent nodes sum descendants unless a future formula engine overrides that logic.

### Persistence Strategy
Use `localStorage` for MVP speed. Keep serialization simple so swapping to Supabase later only changes the persistence layer, not the UI model.

### Import Strategy
Support:

- Flat CSV rows with columns like `id`, `parentId`, `label`, `value`, `type`
- Raw JSON matching the tree shape

Start with strict validation and clear error messages instead of clever auto-healing.

## Risks and Mitigations

### Risk: Tree move logic gets messy
Mitigation: keep pure utility helpers for `find`, `remove`, `insert`, and `recalculate`.

### Risk: Inline editing clashes with drag behavior
Mitigation: separate drag handle and edit controls in node rows.

### Risk: Import format ambiguity
Mitigation: document one canonical CSV schema first and validate against it.

### Risk: PNG export looks clipped
Mitigation: export a dedicated capture container with controlled sizing and padding.

## Acceptance Criteria

### Functional
- User can edit any editable node and see updates immediately.
- Parent totals always match child sums after edits, adds, deletes, or moves.
- User can compare two trees in one dashboard view.
- User can import a valid CSV or JSON file into a working tree.
- User can export a readable PNG of the tree panel.
- Data persists after refresh in the same browser.

### Demo Readiness
- App boots locally with one command path.
- Default tree loads with meaningful sample data.
- Main actions complete without console errors in the happy path.
- Layout is readable on laptop-sized screens.

## Build Order
1. Scaffold the app and install dependencies.
2. Add types, seed data, and calculation helpers.
3. Implement Zustand store with CRUD and move actions.
4. Build the tree UI and inline editing.
5. Create the dashboard page and comparison layout.
6. Add local persistence.
7. Add import and export features.
8. Polish validation, charts, and visual design.

## First Working Milestone
Ship a local demo where:

- `/dashboard` loads a default "Total Dollar Sales" tree.
- Nodes can be edited inline.
- Parent values recalculate automatically.
- Users can add and delete nodes.
- Tree state survives page refresh.

## Recommended Next Step
Start by scaffolding the app and implementing the data model, seed data, calculation helpers, and Zustand store before touching CSV import or export. That gives the MVP a stable core and makes every later feature easier to layer on.
