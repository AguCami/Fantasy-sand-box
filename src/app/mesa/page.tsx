"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { generateCave, generateDungeon, type Dungeon } from "@/engine/dungeon";
import type { Token } from "@/components/table/Table3D";
import type { PaintedMapInfo } from "@/components/table/PaintedMap";
import { PORTRAITS } from "@/lib/art";
import { DiceTray, useDiceThrow } from "@/components/dice";
import { DiceBar } from "@/components/dice/DiceBar";

const Table3D = dynamic(() => import("@/components/table/Table3D"), {
  ssr: false,
  loading: () => <div className="flex size-full items-center justify-center text-mist">Preparando la mesa…</div>,
});

/** Mapas ya pintados por IA a partir de cuevas generadas (semilla 42). */
const PAINTED: { id: string; label: string; map: PaintedMapInfo }[] = [
  {
    id: "cueva",
    label: "Cueva de las antorchas",
    map: { color: "/art/maps/cueva-42.webp", height: "/art/maps/cueva-42-altura.png", cellsX: 42, cellsY: 28, offsetX: 1, offsetY: 0, relief: 2.3 },
  },
  {
    id: "gruta",
    label: "Gruta de cristal",
    map: { color: "/art/maps/gruta-42.webp", height: "/art/maps/cueva-42-altura.png", cellsX: 42, cellsY: 28, offsetX: 1, offsetY: 0, relief: 2.3 },
  },
];

/** Ubica a la compañía en celdas libres alrededor de la primera cámara. */
function placeParty(d: Dungeon): Token[] {
  const r = d.rooms[0];
  const spots: [number, number][] = [];
  for (let y = r.y - 1; y <= r.y + r.h && spots.length < 3; y++)
    for (let x = r.x - 1; x <= r.x + r.w && spots.length < 3; x++) if (d.grid[y]?.[x] === 1) spots.push([x, y]);
  const party = [
    { id: "ysolde", name: "Ysolde Ceniza", portrait: PORTRAITS[0].src, color: "#f2b25c" },
    { id: "ilse", name: "Ilse de la Bruma", portrait: PORTRAITS[1].src, color: "#e050a8" },
    { id: "brann", name: "Brann Hollowmere", color: "#3cc8b9" },
  ];
  return party.map((p, i) => ({ ...p, x: spots[i * 1][0], y: spots[i * 1][1] }));
}

type Mode = "cueva" | "gruta" | "mazmorra";

export default function TablePage() {
  const [mode, setMode] = useState<Mode>("cueva");
  const [seed, setSeed] = useState(1042);
  const painted = PAINTED.find((p) => p.id === mode);
  const dungeon = useMemo(() => (painted ? generateCave(42) : generateDungeon(seed)), [painted, seed]);
  const [tokens, setTokens] = useState<Token[]>(() => placeParty(generateCave(42)));
  const [selected, setSelected] = useState<string | null>("ysolde");
  const dice = useDiceThrow();

  const switchTo = (m: Mode, s = seed) => {
    setMode(m);
    setSeed(s);
    setTokens(placeParty(m === "mazmorra" ? generateDungeon(s) : generateCave(42)));
  };

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-xs tracking-[0.3em] text-teal uppercase">Prototipo · Mesa 2.5D</p>
          <h1 className="rune-title text-3xl font-bold">{painted?.label ?? "Mazmorra procedural"}</h1>
          <p className="text-sm text-mist">
            Arrastrá para girar · rueda para zoom · elegí una miniatura y tocá el piso para moverla
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {PAINTED.map((p) => (
            <button key={p.id} className={`btn ${mode === p.id ? "" : "btn-ghost"}`} onClick={() => switchTo(p.id as Mode)}>
              {p.label}
            </button>
          ))}
          <button
            className={`btn ${mode === "mazmorra" ? "" : "btn-ghost"}`}
            onClick={() => switchTo("mazmorra", mode === "mazmorra" ? Math.floor(Math.random() * 1_000_000) : seed)}
          >
            {mode === "mazmorra" ? "Otra mazmorra" : "Mazmorra de bloques"}
          </button>
        </div>
      </div>
      <div className="panel relative h-[calc(100dvh-220px)] min-h-[520px] overflow-hidden p-0">
        <Table3D
          key={mode}
          dungeon={dungeon}
          map={painted?.map}
          tokens={tokens}
          selected={selected}
          onSelect={setSelected}
          onMove={(id, x, y) => setTokens((ts) => ts.map((t) => (t.id === id ? { ...t, x, y } : t)))}
        />
        <div className="pointer-events-none absolute bottom-4 left-4 flex gap-2">
          {tokens.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelected(t.id)}
              className={`pointer-events-auto rounded-full border px-3 py-1 text-sm backdrop-blur ${
                selected === t.id ? "border-teal bg-teal/15 text-parchment" : "border-edge bg-black/40 text-mist"
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute right-4 bottom-4">
          <DiceBar who={tokens.find((t) => t.id === selected)?.name.split(" ")[0] ?? "DM"} onRoll={dice.toss} />
        </div>
      </div>
      <DiceTray roll={dice.current} />
    </div>
  );
}
