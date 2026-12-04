"use client";

import type { RollLogEntry } from "@/lib/store";
import { RollDetail } from "./RollDetail";

export function RollLog({ log, onClear }: { log: RollLogEntry[]; onClear?: () => void }) {
  return (
    <aside className="panel flex max-h-[70dvh] flex-col p-5" aria-label="Registro de tiradas">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm tracking-wider text-gold uppercase">Registro de tiradas</h2>
        {onClear && log.length > 0 && (
          <button onClick={onClear} className="text-xs text-mist hover:text-parchment">
            Limpiar
          </button>
        )}
      </div>
      {log.length === 0 ? (
        <p className="mt-4 text-sm text-mist">Las tiradas de la mesa aparecen acá.</p>
      ) : (
        <ol className="mt-4 space-y-3 overflow-y-auto pr-1" aria-live="polite">
          {log.map((e) => (
            <li key={e.id} className="roll-in rounded-lg border border-edge bg-black/20 p-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm">
                  <span className="text-mist">{e.characterName}</span> · {e.label}
                </p>
                <span
                  className={`font-display text-2xl tabular-nums ${
                    e.success === undefined ? "text-gold" : e.success ? "text-emerald-300" : "text-blood"
                  }`}
                >
                  {e.total}
                </span>
              </div>
              <p className="mt-1 text-xs text-mist/80 tabular-nums">
                {e.notation} → <RollDetail text={e.detail} />
                {e.target !== undefined && ` · objetivo ${e.target}`}
              </p>
              {(e.degree || e.success !== undefined) && (
                <p className={`mt-1 text-xs ${e.success ? "text-emerald-300" : "text-blood"}`}>
                  {e.degree ?? (e.success ? "Éxito" : "Fallo")}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
