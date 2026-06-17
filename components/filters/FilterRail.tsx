"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, RotateCcw, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { filterDefinitions } from "@/lib/metrics";
import { sampleDataFilterOptions } from "@/lib/sample-data";
import { useDecompositionStore } from "@/store/useDecompositionStore";

const defaultExpandedFilters = new Set(["category", "periods", "gm_manuf", "gm_brand"]);

export function FilterRail() {
  const { filters, toggleFilterValue, clearFilter, resetFilters } = useDecompositionStore();
  const [search, setSearch] = useState<Record<string, string>>({});
  const [expandedFilters, setExpandedFilters] = useState<Record<string, boolean>>(
    Object.fromEntries(filterDefinitions.map((filter) => [filter.id, defaultExpandedFilters.has(filter.id)])),
  );

  const activeCount = useMemo(
    () => Object.values(filters).reduce((count, values) => count + values.length, 0),
    [filters],
  );

  const activeChips = useMemo(
    () =>
      filterDefinitions.flatMap((filter) =>
        (filters[filter.id] ?? []).map((value) => ({
          id: `${filter.id}-${value}`,
          label: filter.label,
          value,
        })),
      ),
    [filters],
  );

  return (
    <aside className="w-full xl:sticky xl:top-4 xl:h-[calc(100vh-2rem)] xl:w-[284px] xl:self-start">
      <Card className="flex h-full flex-col overflow-hidden">
        <div className="border-b border-[color:var(--border)] bg-[linear-gradient(135deg,rgba(255,255,255,0.9),rgba(239,230,214,0.86))] px-4 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--muted-foreground)]">Filters</p>
              <h2 className="mt-1 text-lg font-semibold">Analysis context</h2>
            </div>
            <div className="rounded-full border border-[color:var(--border)] bg-white/85 px-2.5 py-1 text-xs font-medium text-[color:var(--muted-foreground)]">
              {activeCount} selected
            </div>
          </div>

          {activeChips.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {activeChips.slice(0, 6).map((chip) => (
                <span
                  key={chip.id}
                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-[color:var(--border)] bg-white px-2.5 py-1 text-[11px] text-[color:var(--muted-foreground)]"
                >
                  <span className="truncate">{chip.value}</span>
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-4 flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={resetFilters} className="h-8 rounded-full px-3">
              <RotateCcw className="mr-2 h-3.5 w-3.5" />
              Reset
            </Button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-auto p-3">
          {filterDefinitions.map((filter) => {
            const values = sampleDataFilterOptions[filter.id] ?? [];
            const searchValue = search[filter.id] ?? "";
            const selectedValues = filters[filter.id] ?? [];
            const isExpanded = expandedFilters[filter.id] ?? false;
            const filteredOptions = filter.searchable
              ? values.filter((value) => value.toLowerCase().includes(searchValue.toLowerCase()))
              : values;

            return (
              <section key={filter.id} className="rounded-[20px] border border-[color:var(--border)] bg-white/68">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setExpandedFilters((current) => ({
                      ...current,
                      [filter.id]: !isExpanded,
                    }))
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setExpandedFilters((current) => ({
                        ...current,
                        [filter.id]: !isExpanded,
                      }));
                    }
                  }}
                  className="flex w-full items-start justify-between gap-3 px-3 py-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{filter.label}</p>
                    <p className="mt-1 text-[11px] text-[color:var(--muted-foreground)]">
                      {selectedValues.length > 0 ? `${selectedValues.length} selected` : `${values.length} available`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {selectedValues.length > 0 ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          clearFilter(filter.id);
                        }}
                        className="rounded-full p-1 text-[color:var(--muted-foreground)] hover:bg-black/5"
                        aria-label={`Clear ${filter.label}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 text-[color:var(--muted-foreground)]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[color:var(--muted-foreground)]" />
                    )}
                  </div>
                </div>

                {isExpanded ? (
                  <div className="space-y-3 border-t border-[color:var(--border)] px-3 pb-3 pt-2">
                    {filter.searchable ? (
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[color:var(--muted-foreground)]" />
                        <Input
                          value={searchValue}
                          onChange={(event) =>
                            setSearch((current) => ({
                              ...current,
                              [filter.id]: event.target.value,
                            }))
                          }
                          className="h-9 rounded-xl bg-white/90 pl-8 text-sm"
                          placeholder={`Search ${filter.label}`}
                        />
                      </div>
                    ) : null}

                    {selectedValues.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {selectedValues.map((value) => (
                          <button
                            key={`${filter.id}-selected-${value}`}
                            type="button"
                            onClick={() => toggleFilterValue(filter.id, value)}
                            className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#17112b] px-2.5 py-1 text-[11px] font-medium text-white"
                          >
                            <span className="truncate">{value}</span>
                            <X className="h-3 w-3" />
                          </button>
                        ))}
                      </div>
                    ) : null}

                    <div className="grid grid-cols-1 gap-2">
                      {filteredOptions.slice(0, 12).map((option) => {
                        const selected = selectedValues.includes(option);
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => toggleFilterValue(filter.id, option)}
                            className={`rounded-xl border px-3 py-2 text-left text-sm transition ${
                              selected
                                ? "border-[#17112b] bg-[#17112b] text-white"
                                : "border-[color:var(--border)] bg-white text-[color:var(--foreground)] hover:bg-black/5"
                            }`}
                          >
                            <span className="block truncate">{option}</span>
                          </button>
                        );
                      })}
                    </div>

                    {filteredOptions.length > 12 ? (
                      <p className="text-[11px] text-[color:var(--muted-foreground)]">
                        Showing 12 of {filteredOptions.length} options. Refine with search to narrow further.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      </Card>
    </aside>
  );
}
