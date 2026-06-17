import { DecompositionNode } from "@/lib/types";
import { MetricFormat } from "@/lib/semantic-types";

export const formatNodeValue = (value: number, unit = "$") => {
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
  return unit === "%" ? `${formatted}%` : `${unit}${formatted}`;
};

export const formatMetricValue = (value: number, format: MetricFormat, maximumFractionDigits = 1) => {
  if (format === "currency") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits,
    }).format(value);
  }

  if (format === "percent") {
    return new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits,
    }).format(value);
  }

  if (format === "ratio") {
    return new Intl.NumberFormat("en-US", {
      maximumFractionDigits,
    }).format(value);
  }

  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits,
  }).format(value);
};

export const cloneNode = (node: DecompositionNode): DecompositionNode => ({
  ...node,
  children: node.children.map(cloneNode),
});

export const recalculateTree = (node: DecompositionNode): DecompositionNode => {
  const cloned = cloneNode(node);

  if (cloned.children.length === 0) {
    return cloned;
  }

  cloned.children = cloned.children.map(recalculateTree);
  cloned.value = cloned.children.reduce((sum, child) => sum + child.value, 0);
  return cloned;
};

export const findNode = (
  node: DecompositionNode,
  nodeId: string,
): DecompositionNode | null => {
  if (node.id === nodeId) {
    return node;
  }

  for (const child of node.children) {
    const result = findNode(child, nodeId);
    if (result) {
      return result;
    }
  }

  return null;
};

export const findParentNode = (
  node: DecompositionNode,
  childId: string,
): DecompositionNode | null => {
  for (const child of node.children) {
    if (child.id === childId) {
      return node;
    }

    const nested = findParentNode(child, childId);
    if (nested) {
      return nested;
    }
  }

  return null;
};

export const updateNodeInTree = (
  node: DecompositionNode,
  nodeId: string,
  updater: (target: DecompositionNode) => DecompositionNode,
): DecompositionNode => {
  if (node.id === nodeId) {
    return updater(cloneNode(node));
  }

  return {
    ...node,
    children: node.children.map((child) => updateNodeInTree(child, nodeId, updater)),
  };
};

export const removeNodeFromTree = (
  node: DecompositionNode,
  nodeId: string,
): { tree: DecompositionNode; removed: DecompositionNode | null } => {
  let removed: DecompositionNode | null = null;

  const nextChildren = node.children
    .filter((child) => {
      if (child.id === nodeId) {
        removed = cloneNode(child);
        return false;
      }
      return true;
    })
    .map((child) => {
      const result = removeNodeFromTree(child, nodeId);
      if (result.removed) {
        removed = result.removed;
      }
      return result.tree;
    });

  return {
    tree: { ...node, children: nextChildren },
    removed,
  };
};

export const insertNodeIntoTree = (
  node: DecompositionNode,
  parentId: string,
  childNode: DecompositionNode,
  index?: number,
): DecompositionNode => {
  if (node.id === parentId) {
    const nextChildren = [...node.children];
    const safeIndex = index === undefined ? nextChildren.length : Math.min(Math.max(index, 0), nextChildren.length);
    nextChildren.splice(safeIndex, 0, childNode);
    return { ...node, children: nextChildren };
  }

  return {
    ...node,
    children: node.children.map((child) => insertNodeIntoTree(child, parentId, childNode, index)),
  };
};

export const moveNodeInTree = (
  root: DecompositionNode,
  nodeId: string,
  destinationParentId: string,
  index: number,
): DecompositionNode => {
  const removedResult = removeNodeFromTree(root, nodeId);
  if (!removedResult.removed) {
    return root;
  }

  return insertNodeIntoTree(removedResult.tree, destinationParentId, removedResult.removed, index);
};
