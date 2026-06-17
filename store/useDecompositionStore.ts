"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  findParentNode,
  insertNodeIntoTree,
  moveNodeInTree,
  recalculateTree,
  removeNodeFromTree,
  updateNodeInTree,
} from "@/lib/calculations";
import { decompositionTemplates } from "@/lib/decomposition-templates";
import { rootMetricIds } from "@/lib/metrics";
import { createSeedTrees } from "@/lib/seed";
import { DecompositionNode, DecompositionTree, NodeType } from "@/lib/types";

type FilterState = Record<string, string[]>;

type DecompositionStore = {
  trees: DecompositionTree[];
  activeTreeId: string;
  compareTreeId: string;
  rootMetricId: string;
  templateId: string;
  selectedDerivedNodeId: string | null;
  filters: FilterState;
  setActiveTree: (treeId: string) => void;
  setCompareTree: (treeId: string) => void;
  setRootMetric: (metricId: string) => void;
  setTemplate: (templateId: string) => void;
  setSelectedDerivedNodeId: (nodeId: string | null) => void;
  toggleFilterValue: (filterId: string, value: string) => void;
  clearFilter: (filterId: string) => void;
  resetFilters: () => void;
  resetDemoData: () => void;
  updateNode: (treeId: string, nodeId: string, updates: Partial<DecompositionNode>) => void;
  addChildNode: (treeId: string, parentId: string, type?: NodeType) => void;
  addSiblingNode: (treeId: string, nodeId: string, type?: NodeType) => void;
  deleteNode: (treeId: string, nodeId: string) => void;
  moveNode: (treeId: string, nodeId: string, parentId: string, index: number) => void;
};

const seedTrees = createSeedTrees();
const defaultRootMetricId = rootMetricIds[0];
const defaultTemplateId = Object.keys(decompositionTemplates)[0];
const defaultFilters: FilterState = {
  category: ["Cereal"],
  markets: [],
  periods: ["FYTD"],
  gm_manuf: ["GENERAL MILLS"],
  gm_franchise: [],
  gm_brand: [],
  gm_sub_brand: [],
  gm_size: [],
  new_disco_estab: [],
  item: [],
};

const touchTree = (tree: DecompositionTree): DecompositionTree => ({
  ...tree,
  updatedAt: new Date().toISOString(),
});

const updateTreeById = (
  trees: DecompositionTree[],
  treeId: string,
  updater: (tree: DecompositionTree) => DecompositionTree,
) => trees.map((tree) => (tree.id === treeId ? updater(tree) : tree));

const createNodeId = () => {
  if (typeof globalThis !== "undefined" && "crypto" in globalThis) {
    const cryptoObject = globalThis.crypto as Crypto & {
      randomUUID?: () => string;
    };

    if (typeof cryptoObject.randomUUID === "function") {
      return `node-${cryptoObject.randomUUID()}`;
    }
  }

  return `node-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const buildNode = (type: NodeType): DecompositionNode => ({
  id: createNodeId(),
  label: type === "base" ? "New Base Driver" : type === "incremental" ? "New Incremental Driver" : "New Driver",
  value: 0,
  unit: "$",
  formula: "",
  type,
  editable: true,
  color:
    type === "base"
      ? "#0f766e"
      : type === "incremental"
        ? "#c2410c"
        : type === "driver"
          ? "#b45309"
          : "#7c3aed",
  children: [],
});

export const useDecompositionStore = create<DecompositionStore>()(
  persist(
    (set) => ({
      trees: seedTrees,
      activeTreeId: seedTrees[0].id,
      compareTreeId: seedTrees[1].id,
      rootMetricId: defaultRootMetricId,
      templateId: defaultTemplateId,
      selectedDerivedNodeId: null,
      filters: defaultFilters,
      setActiveTree: (treeId) => set({ activeTreeId: treeId }),
      setCompareTree: (treeId) => set({ compareTreeId: treeId }),
      setRootMetric: (metricId) => set({ rootMetricId: metricId, selectedDerivedNodeId: null }),
      setTemplate: (templateId) => set({ templateId, selectedDerivedNodeId: null }),
      setSelectedDerivedNodeId: (nodeId) => set({ selectedDerivedNodeId: nodeId }),
      toggleFilterValue: (filterId, value) =>
        set((state) => {
          const currentValues = state.filters[filterId] ?? [];
          const nextValues = currentValues.includes(value)
            ? currentValues.filter((entry) => entry !== value)
            : [...currentValues, value];

          return {
            filters: {
              ...state.filters,
              [filterId]: nextValues,
            },
            selectedDerivedNodeId: null,
          };
        }),
      clearFilter: (filterId) =>
        set((state) => ({
          filters: {
            ...state.filters,
            [filterId]: [],
          },
          selectedDerivedNodeId: null,
        })),
      resetFilters: () => set({ filters: defaultFilters, selectedDerivedNodeId: null }),
      resetDemoData: () =>
        set({
          trees: createSeedTrees(),
          activeTreeId: seedTrees[0].id,
          compareTreeId: seedTrees[1].id,
          rootMetricId: defaultRootMetricId,
          templateId: defaultTemplateId,
          selectedDerivedNodeId: null,
          filters: defaultFilters,
        }),
      updateNode: (treeId, nodeId, updates) =>
        set((state) => ({
          trees: updateTreeById(state.trees, treeId, (tree) =>
            touchTree({
              ...tree,
              root: recalculateTree(
                updateNodeInTree(tree.root, nodeId, (target) => ({
                  ...target,
                  ...updates,
                })),
              ),
            }),
          ),
        })),
      addChildNode: (treeId, parentId, type = "subdriver") =>
        set((state) => ({
          trees: updateTreeById(state.trees, treeId, (tree) =>
            touchTree({
              ...tree,
              root: recalculateTree(insertNodeIntoTree(tree.root, parentId, buildNode(type))),
            }),
          ),
        })),
      addSiblingNode: (treeId, nodeId, type = "subdriver") =>
        set((state) => ({
          trees: updateTreeById(state.trees, treeId, (tree) => {
            const parent = findParentNode(tree.root, nodeId);
            if (!parent) {
              return tree;
            }

            const siblingIndex = parent.children.findIndex((child) => child.id === nodeId);
            return touchTree({
              ...tree,
              root: recalculateTree(
                insertNodeIntoTree(tree.root, parent.id, buildNode(type), siblingIndex + 1),
              ),
            });
          }),
        })),
      deleteNode: (treeId, nodeId) =>
        set((state) => ({
          trees: updateTreeById(state.trees, treeId, (tree) => {
            if (tree.root.id === nodeId) {
              return tree;
            }

            const result = removeNodeFromTree(tree.root, nodeId);
            return touchTree({
              ...tree,
              root: recalculateTree(result.tree),
            });
          }),
        })),
      moveNode: (treeId, nodeId, parentId, index) =>
        set((state) => ({
          trees: updateTreeById(state.trees, treeId, (tree) =>
            touchTree({
              ...tree,
              root: recalculateTree(moveNodeInTree(tree.root, nodeId, parentId, index)),
            }),
          ),
        })),
    }),
    {
      name: "tracex-decomposition-store",
      partialize: (state) => ({
        trees: state.trees,
        activeTreeId: state.activeTreeId,
        compareTreeId: state.compareTreeId,
        rootMetricId: state.rootMetricId,
        templateId: state.templateId,
        selectedDerivedNodeId: state.selectedDerivedNodeId,
        filters: state.filters,
      }),
    },
  ),
);
