import sampleData from "@/data/sample-data.json";

export type FactValue = string | number | null;
export type FactRow = Record<string, FactValue>;

export const sampleDataRows = sampleData as FactRow[];

const getUniqueValues = (field: string) =>
  Array.from(
    new Set(
      sampleDataRows
        .map((row) => row[field])
        .filter((value): value is string | number => value !== null && value !== undefined && value !== ""),
    ),
  )
    .map((value) => String(value))
    .sort((left, right) => left.localeCompare(right));

export const sampleDataFilterOptions: Record<string, string[]> = {
  category: getUniqueValues("Category"),
  markets: getUniqueValues("Markets"),
  periods: getUniqueValues("Periods"),
  gm_manuf: getUniqueValues("GM_MANUF"),
  gm_franchise: getUniqueValues("GM_FRANCHISE"),
  gm_brand: getUniqueValues("GM_BRAND"),
  gm_sub_brand: getUniqueValues("GM_SUB_BRAND"),
  gm_size: getUniqueValues("GM_SIZE"),
  new_disco_estab: getUniqueValues("NDE"),
  item: getUniqueValues("ITEM_CODE"),
};
