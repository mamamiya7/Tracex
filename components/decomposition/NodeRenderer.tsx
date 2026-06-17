"use client";

import { useState } from "react";
import { ChevronRight, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatNodeValue } from "@/lib/calculations";
import { DecompositionNode } from "@/lib/types";
import { useDecompositionStore } from "@/store/useDecompositionStore";

type ArboristNode = {
  data: DecompositionNode;
  isOpen: boolean;
  level: number;
  toggle: () => void;
};

interface NodeRendererProps {
  node: ArboristNode;
  style: React.CSSProperties;
  treeId: string;
}

export function NodeRenderer({ node, style, treeId }: NodeRendererProps) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(node.data.label);
  const [value, setValue] = useState(String(node.data.value));
  const { updateNode, addChildNode, deleteNode } = useDecompositionStore();

  const handleSave = () => {
    updateNode(treeId, node.data.id, {
      label,
      value: Number(value) || 0,
    });
    setEditing(false);
  };

  return (
    <div
      style={style}
      className="group mx-2 my-1 flex items-center gap-3 rounded-2xl border border-transparent bg-white/70 px-3 py-2 transition hover:border-[color:var(--border)] hover:bg-white"
    >
      <button
        type="button"
        onClick={() => node.toggle()}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-black/5 text-[color:var(--muted-foreground)]"
      >
        <ChevronRight
          className={`h-4 w-4 transition ${node.isOpen ? "rotate-90" : ""} ${node.data.children.length === 0 ? "opacity-30" : ""}`}
        />
      </button>

      <div
        className="h-3 w-3 rounded-full"
        style={{ backgroundColor: node.data.color ?? "#1d4ed8" }}
        aria-hidden="true"
      />

      {editing ? (
        <div className="flex flex-1 items-center gap-2">
          <Input value={label} onChange={(event) => setLabel(event.target.value)} className="max-w-60" />
          <Input
            type="number"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="max-w-36"
          />
          <Button size="sm" onClick={handleSave}>
            <Save className="mr-1 h-4 w-4" />
            Save
          </Button>
        </div>
      ) : (
        <>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-medium">{node.data.label}</span>
            <span className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted-foreground)]">
              {node.data.type}
            </span>
          </div>
          <div className="w-28 text-right font-mono text-sm">{formatNodeValue(node.data.value, node.data.unit)}</div>
          <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => addChildNode(treeId, node.data.id)}>
              <Plus className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => deleteNode(treeId, node.data.id)}
              disabled={node.data.type === "root"}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
