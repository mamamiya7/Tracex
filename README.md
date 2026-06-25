# Tracex

Tracex is a web-based CPG analytics workspace for exploring Nielsen-style sales decomposition.

It is designed around the workflow commercial teams actually use:
- start from a top-line question like `Why is sales changing?`
- break the answer into `Base` and `Incremental`
- drill into promo mechanics, established/new/discontinued movement, and commercial drivers
- validate the answer against detailed rows before sharing it

## Current MVP

The current app includes:
- a vertical decomposition canvas inspired by Bedrock-style analysis
- question-led entry points for common business questions
- semantic metric and template selection
- Nielsen-style slicer rail for category, market, manufacturer, brand, size, and item
- answer strip for fast interpretation of the current filtered slice
- node inspector with supporting driver facts
- detailed drill mode with summary and detailed tabs
- grouping by franchise, brand, size, or item
- search
- sorting
- CSV export
- sample-data-backed analytics using processed Nielsen-style rows

## Product Direction

Tracex is being built as a web version of a broader Excel-based analytics system, with decomposition as the core experience and additional views growing around it.

Planned next layers include:
- waterfall view
- stronger compare mode
- driver view
- diagnostic view
- richer decomposition math for multiplicative driver attribution

## Tech Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- Zustand
- Recharts
- `xlsx` for workbook-derived sample data work

## Run Locally

```powershell
npm install
npm run dev
```

Then open:

```text
http://localhost:3000/dashboard
```

## Important Files

- `app/dashboard/page.tsx`
  Main dashboard shell and answer strip
- `components/decomposition/DecompositionWorkspace.tsx`
  Canvas, inspector, guided next steps, and drill integration
- `components/decomposition/DetailedDrillTable.tsx`
  Analyst-facing detailed drill experience
- `components/filters/FilterRail.tsx`
  Nielsen-style filter rail
- `lib/analytics.ts`
  Metric evaluation, filtered aggregation, drill rows, and answer summaries
- `lib/decomposition-templates.ts`
  Decomposition template registry
- `lib/metrics.ts`
  Semantic metric dictionary
- `data/sample-data.json`
  Sample processed Nielsen-style fact rows

## Notes

- The current repo uses sample processed data, not a production data connector.
- Some decomposition branches are additive contribution trees.
- More advanced commercial-driver decomposition will later need `ceteris paribus` or Shapley-style attribution where drivers interact.

## Verification

The current workspace has been verified with:

```powershell
npm run lint
npm run build
```
