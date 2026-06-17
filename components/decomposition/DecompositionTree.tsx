"use client";

import { useMemo } from "react";
import { Tree } from "react-arborist";
import { Card } from "@/components/ui/card";
import { DecompositionNode } from "@/lib/types";
import { useDecompositionStore } from "@/store/useDecompositionStore";
import { NodeRenderer } from "@/components/decomposition/NodeRenderer";

interface DecompositionTreeProps {
  treeId: string;
  title: string;
  scenario: string;
}

export function DecompositionTreeView({ treeId, title, scenario }: DecompositionTreeProps) {
  const { trees, moveNode } = useDecompositionStore();
  const tree = trees.find((entry) => entry.id === treeId);

  const data = useMemo(() => (tree ? [tree.root] : []), [tree]);

  if (!tree) {
    return (
      <Card className="p-6">
        <p>Tree not found.</p>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-[color:var(--border)] bg-[color:var(--muted)]/70 px-5 py-4">
        <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--muted-foreground)]">{scenario}</p>
        <h2 className="mt-1 text-xl font-semibold">{title}</h2>
      </div>
      <div className="h-[640px] bg-white/70 p-3">
        <Tree<DecompositionNode>
          data={data}
          openByDefault
          width={560}
          height={600}
          rowHeight={60}
          indent={24}
          paddingTop={8}
          paddingBottom={8}
          onMove={({ dragIds, parentId, index }) => {
            const dragId = dragIds[0];
            if (!dragId || !parentId) {
              return;
            }
            moveNode(treeId, dragId, parentId, index);
          }}
        >
          {(props) => <NodeRenderer {...props} treeId={treeId} />}
        </Tree>
      </div>
    </Card>
  );
}
