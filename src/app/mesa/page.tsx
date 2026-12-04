"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { generateDungeon, type Dungeon } from "@/engine/dungeon";
import type { Token } from "@/components/table/Table3D";
import { PORTRAITS } from "@/lib/art";

const Table3D = dynamic(() => import("@/components/table/Table3D"), {
  ssr: false,
  loading: () => <div className="flex size-full items-center justify-center text-mist">Preparando la mesa…</div>,
});

/** Ubica la compañía en las primeras celdas de piso de la primera sala. */
function placeParty(d: Dungeon): Token[] {
  const r = d.rooms[0];
  const spots = [
    [r.x + 1, r.y + 1],
    [r.x + 2, r.y + 1],
    [r.x + 1, r.y + 2],
  ];
  const party = [
    { id: "ysolde", name: "Ysolde Ceniza", portrait: PORTRAITS[0].src, color: "#f2b25c" },
    { id: "ilse", name: "Ilse de la Bruma", portrait: PORTRAITS[1].src, color: "#e050a8" },
    { id: "brann", name: "Brann Hollowmere", color: "#3cc8b9" },
  ];
  return party.map((p, i) => ({ ...p, x: spots[i][0], y: spots[i][1] }));
}

export default function TablePage() {
  const [seed, setSeed] = useState(1042);
  const dungeon = useMemo(() => generateDungeon(seed), [seed]);
  const [tokens, setTokens] = useState<Token[]>(() => placeParty(generateDungeon(1042)));
  const [selected, setSelected] = useState<string | null>("ysolde");

  const regenerate = () => {
    const next = Math.floor(Math.random() * 1_000_000);
    setSeed(next);
    setTokens(placeParty(generateDungeon(next)));
  };

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-xs tracking-[0.3em] text-teal uppercase">Prototipo · Mesa 2.5D</p>
          <h1 className="rune-title text-3xl font-bold">La cripta inundada</h1>
          <p className="text-sm text-mist">
            Arrastrá para girar · rueda para zoom · elegí una miniatura y tocá el piso para moverla
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-mist tabular-nums">Semilla {seed}</span>
          <button className="btn" onClick={regenerate}>
            Generar otra mazmorra
          </button>
        </div>
      </div>
      <div className="panel relative h-[calc(100dvh-220px)] min-h-[520px] overflow-hidden p-0">
        <Table3D
          dungeon={dungeon}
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
      </div>
    </div>
  );
}
