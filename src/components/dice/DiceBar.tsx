"use client";

import { useState } from "react";
import { describe, roll, DiceError, type RollResult } from "@/engine/dice";
import { RollDetail } from "@/components/RollDetail";

const QUICK = ["d4", "d6", "d8", "d10", "d12", "d20", "d100"];

interface Entry {
  id: number;
  who: string;
  notation: string;
  result: RollResult;
}

/** Bandeja de tiradas libres para la mesa: dados rápidos o notación escrita. */
export function DiceBar({ who, onRoll }: { who: string; onRoll: (r: RollResult) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<Entry[]>([]);

  const toss = (notation: string) => {
    try {
      const r = roll(notation);
      setError(null);
      onRoll(r);
      setLog((l) => [{ id: Date.now(), who, notation, result: r }, ...l].slice(0, 4));
    } catch (e) {
      setError(e instanceof DiceError ? e.message : "Tirada inválida");
    }
  };

  return (
    <div className="pointer-events-auto w-[320px] rounded-xl border border-edge bg-black/55 p-3 backdrop-blur">
      <div className="flex flex-wrap gap-1.5">
        {QUICK.map((d) => (
          <button key={d} onClick={() => toss(d)} className="rounded-md border border-edge px-2 py-1 font-display text-xs text-parchment hover:border-gold hover:text-gold">
            {d}
          </button>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) toss(text.trim());
        }}
      >
        <input
          aria-label="Notación de dados"
          className="field min-w-0 flex-1 py-1 text-sm"
          placeholder="2d20kh1+5 · 4d6kh3 · 3dF"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn px-3 py-1 text-xs">Tirar</button>
      </form>
      {error && <p className="mt-1 text-xs text-blood">{error}</p>}
      {log.length > 0 && (
        <ol className="mt-2 space-y-1 text-sm">
          {log.map((e, i) => (
            <li key={e.id} className={`flex items-baseline justify-between gap-2 ${i ? "opacity-60" : "roll-in"}`} style={i ? undefined : { animationDelay: "1.2s" }}>
              <span className="truncate text-mist">
                {e.who} · {e.notation} <span className="text-xs tabular-nums">→ <RollDetail text={describe(e.result)} /></span>
              </span>
              <span className="font-display text-xl text-gold tabular-nums">{e.result.total}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
