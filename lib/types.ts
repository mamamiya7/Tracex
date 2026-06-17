export type NodeType = "root" | "base" | "incremental" | "driver" | "subdriver";

export interface DecompositionNode {
  id: string;
  label: string;
  value: number;
  unit?: string;
  formula?: string;
  type: NodeType;
  children: DecompositionNode[];
  color?: string;
  editable: boolean;
  metadata?: Record<string, unknown>;
}

export interface DecompositionTree {
  id: string;
  name: string;
  scenario: string;
  root: DecompositionNode;
  createdAt: string;
  updatedAt: string;
}

export interface ImportRow {
  id: string;
  parentId: string | null;
  label: string;
  value: number;
  type: NodeType;
  unit?: string;
  formula?: string;
}
