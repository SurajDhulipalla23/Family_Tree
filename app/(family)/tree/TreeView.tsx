"use client";

import "@xyflow/react/dist/style.css";
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { useFamily } from "@/components/FamilyProvider";
import { SearchIcon, TargetIcon } from "@/components/Icons";
import { matchesQuery } from "@/components/PersonPicker";
import { lifespan, shortPlace } from "@/lib/family";
import { layoutTree, PERSON_H, PERSON_W, UNION_NODE_SIZE } from "@/lib/treeLayout";
import type { Person } from "@/lib/types";

type PersonNodeData = { person: Person; isMe: boolean; isSelected: boolean };
type PersonNodeType = Node<PersonNodeData, "person">;
type UnionNodeType = Node<Record<string, never>, "union">;

const hiddenHandle = "!h-px !w-px !min-h-0 !min-w-0 !border-0 !bg-transparent";

const PersonNode = memo(function PersonNode({ data }: NodeProps<PersonNodeType>) {
  const { person, isMe, isSelected } = data;
  const sub = person.headline ?? shortPlace(person.location_name) ?? lifespan(person);
  return (
    <div
      style={{ width: PERSON_W, height: PERSON_H }}
      className={`flex cursor-pointer items-center gap-3 rounded-2xl border bg-surface px-3 shadow-card transition duration-150 hover:-translate-y-px hover:shadow-lift ${
        isSelected ? "border-accent ring-[3px] ring-accent/30" : isMe ? "border-accent/70" : "border-line hover:border-edge"
      }`}
    >
      <Handle id="t" type="target" position={Position.Top} isConnectable={false} className={hiddenHandle} />
      <Handle id="l" type="source" position={Position.Left} isConnectable={false} className={hiddenHandle} />
      <Handle id="r" type="source" position={Position.Right} isConnectable={false} className={hiddenHandle} />
      <Avatar person={person} size={44} className={person.deceased ? "grayscale-[40%]" : ""} />
      <div className="min-w-0">
        <p className="truncate font-display text-[15px] leading-tight text-ink">
          {person.full_name}
          {isMe && (
            <span className="ml-1.5 rounded-full bg-accent-soft px-1.5 py-px align-middle text-[10px] font-semibold tracking-normal text-accent uppercase">
              you
            </span>
          )}
        </p>
        {sub && <p className="mt-0.5 truncate text-xs text-ink-3">{sub}</p>}
      </div>
      <Handle id="b" type="source" position={Position.Bottom} isConnectable={false} className={hiddenHandle} />
    </div>
  );
});

const UnionNode = memo(function UnionNode() {
  return (
    <div style={{ width: UNION_NODE_SIZE, height: UNION_NODE_SIZE }} className="rounded-full bg-[var(--edge)]">
      <Handle id="l" type="target" position={Position.Left} isConnectable={false} className={hiddenHandle} />
      <Handle id="r" type="target" position={Position.Right} isConnectable={false} className={hiddenHandle} />
      <Handle id="b" type="source" position={Position.Bottom} isConnectable={false} className={hiddenHandle} />
    </div>
  );
});

const nodeTypes = { person: PersonNode, union: UnionNode };

export function TreeView() {
  return (
    <ReactFlowProvider>
      <TreeCanvas />
    </ReactFlowProvider>
  );
}

function TreeCanvas() {
  const { people, relationships, me, selectedId, select } = useFamily();
  const { setCenter, fitView } = useReactFlow();
  const containerRef = useRef<HTMLDivElement>(null);
  const focus = useSearchParams().get("focus");

  const layout = useMemo(() => layoutTree(people, relationships), [people, relationships]);
  const positions = useMemo(() => new Map(layout.persons.map((p) => [p.id, p])), [layout]);

  const nodes = useMemo<(PersonNodeType | UnionNodeType)[]>(() => {
    const byId = new Map(people.map((p) => [p.id, p]));
    return [
      ...layout.unions.map<UnionNodeType>((u) => ({
        id: u.id,
        type: "union",
        position: { x: u.x, y: u.y },
        width: UNION_NODE_SIZE,
        height: UNION_NODE_SIZE,
        data: {},
        selectable: false,
        focusable: false,
      })),
      ...layout.persons.map<PersonNodeType>((p) => ({
        id: p.id,
        type: "person",
        position: { x: p.x, y: p.y },
        width: PERSON_W,
        height: PERSON_H,
        data: { person: byId.get(p.id)!, isMe: p.id === me?.id, isSelected: p.id === selectedId },
      })),
    ];
  }, [layout, people, me?.id, selectedId]);

  const edges = useMemo<Edge[]>(
    () =>
      layout.edges.map(({ kind, ...e }) => ({
        ...e,
        type: kind === "partner" ? "straight" : "smoothstep",
        selectable: false,
        focusable: false,
        style: { stroke: "var(--edge)", strokeWidth: 1.5 },
      })),
    [layout],
  );

  const centerOn = useCallback(
    (id: string, zoom = 1) => {
      const p = positions.get(id);
      if (p) void setCenter(p.x + PERSON_W / 2, p.y + PERSON_H / 2, { zoom, duration: 500 });
    },
    [positions, setCenter],
  );

  // Initial view: the person from ?focus=, else the whole tree, unless that would be too
  // small to read (big families, phones), in which case start on yourself.
  const [ready, setReady] = useState(false);
  const viewedFor = useRef<string | null>(null);
  useEffect(() => {
    const key = focus ?? "";
    if (!ready || viewedFor.current === key || people.length === 0) return;
    viewedFor.current = key;
    if (focus && positions.has(focus)) {
      centerOn(focus);
      select(focus);
    } else {
      const xs = layout.persons.map((p) => p.x);
      const ys = layout.persons.map((p) => p.y);
      const width = Math.max(...xs) - Math.min(...xs) + PERSON_W;
      const height = Math.max(...ys) - Math.min(...ys) + PERSON_H;
      const box = containerRef.current;
      const fitZoom = box ? Math.min(box.clientWidth / (width * 1.24), box.clientHeight / (height * 1.24)) : 1;
      if (me && fitZoom < 0.55) centerOn(me.id, 0.8);
      else void fitView({ padding: 0.12, maxZoom: 1 });
    }
  }, [ready, focus, positions, layout, people.length, me, centerOn, fitView, select]);

  if (people.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
        <h1 className="font-display text-3xl">The tree is empty</h1>
        <p className="mt-2 max-w-md text-ink-2">Start it off with your own card, then add parents, partners, and kids from there.</p>
        <Link href="/me" className="btn-primary mt-6">
          Add my card
        </Link>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative flex-1">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => node.type === "person" && select(node.id)}
        onPaneClick={() => select(null)}
        onInit={() => setReady(true)}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        onlyRenderVisibleElements
        minZoom={0.1}
        maxZoom={2}
        colorMode="system"
      >
        <Background gap={24} size={1.3} color="var(--edge)" style={{ opacity: 0.45 }} />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap
          pannable
          zoomable
          className="!hidden md:!block"
          nodeColor={(n) => (n.type === "union" ? "transparent" : n.id === me?.id ? "var(--accent)" : "var(--edge)")}
          maskColor="color-mix(in srgb, var(--paper) 70%, transparent)"
          style={{ background: "var(--surface)" }}
        />
      </ReactFlow>
      <TreeToolbar onPick={(id) => {
        centerOn(id);
        select(id);
      }} />
    </div>
  );
}

function TreeToolbar({ onPick }: { onPick: (id: string) => void }) {
  const { people, me } = useFamily();
  const { fitView } = useReactFlow();
  const [q, setQ] = useState("");
  const results = useMemo(() => (q.trim() ? people.filter((p) => matchesQuery(p, q)).slice(0, 8) : []), [people, q]);

  return (
    <div className="absolute top-3 left-3 z-10 flex w-[min(340px,calc(100%-1.5rem))] flex-col gap-2">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
          <input
            className="field pl-9 shadow-card"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) {
                onPick(results[0].id);
                setQ("");
              }
            }}
            placeholder="Find someone"
            aria-label="Find someone in the tree"
          />
        </div>
        {me && (
          <button className="btn-ghost shrink-0 px-3 shadow-card" onClick={() => onPick(me.id)} title="Find me">
            <TargetIcon className="h-4 w-4" />
            <span className="sr-only">Find me</span>
          </button>
        )}
        <button className="btn-ghost shrink-0 px-3 shadow-card" onClick={() => void fitView({ padding: 0.15, duration: 400 })}>
          All
        </button>
      </div>
      {results.length > 0 && (
        <ul className="overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-lift">
          {results.map((p) => (
            <li key={p.id}>
              <button
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-surface-2"
                onClick={() => {
                  onPick(p.id);
                  setQ("");
                }}
              >
                <Avatar person={p} size={26} />
                <span className="truncate text-sm">{p.full_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
