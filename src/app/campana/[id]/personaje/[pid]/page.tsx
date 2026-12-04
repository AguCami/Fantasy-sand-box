"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { actions, useStore, type Character } from "@/lib/store";
import { getSystem } from "@/systems";
import {
  computeDerived,
  computeResourceMax,
  formatValue,
  makeResolver,
  performRoll,
  type SheetRoll,
  type SystemPack,
} from "@/engine/system";
import { evaluate } from "@/engine/formula";
import { describe } from "@/engine/dice";
import { RollLog } from "@/components/RollLog";
import { RollDetail } from "@/components/RollDetail";
import { DiceTray, useDiceThrow } from "@/components/dice";
import { Backdrop } from "@/components/Backdrop";
import { ART, PORTRAITS, portraitSrc } from "@/lib/art";

export default function CharacterPage() {
  const { id, pid } = useParams<{ id: string; pid: string }>();
  const router = useRouter();
  const { campaigns, ready } = useStore();
  const campaign = campaigns.find((c) => c.id === id);
  const character = campaign?.characters.find((ch) => ch.id === pid);
  const system = campaign ? getSystem(campaign.systemId) : undefined;
  const [last, setLast] = useState<{ roll: SheetRoll; n: number } | null>(null);
  const dice = useDiceThrow();

  if (!ready) return null;
  if (!campaign || !character || !system) {
    return (
      <div className="panel mt-10 p-8 text-center">
        <p className="text-mist">No encontramos este personaje.</p>
        <Link href={campaign ? `/campana/${campaign.id}` : "/"} className="btn mt-4">
          Volver
        </Link>
      </div>
    );
  }

  const update = (fn: (ch: Character) => Character) => actions.updateCharacter(campaign.id, character.id, fn);

  const doRoll = (rollId: string, variantId?: string) => {
    const r = performRoll(system, character.values, rollId, variantId);
    setLast((prev) => ({ roll: r, n: (prev?.n ?? 0) + 1 }));
    dice.toss(r.result);
    actions.logRoll(campaign.id, {
      characterId: character.id,
      characterName: character.name,
      label: r.variant ? `${r.def.label} (${r.variant.label.toLowerCase()})` : r.def.label,
      notation: r.notation,
      detail: describe(r.result),
      total: r.result.total,
      target: r.target,
      success: r.success,
      degree: r.degree,
    });
  };

  const remove = () => {
    if (confirm(`¿Borrar a ${character.name}?`)) {
      actions.deleteCharacter(campaign.id, character.id);
      router.push(`/campana/${campaign.id}`);
    }
  };

  return (
    <div className="space-y-6 pt-6">
      <Backdrop src={ART.campaign} />
      <DiceTray roll={dice.current} />
      <Link href={`/campana/${campaign.id}`} className="text-sm text-mist hover:text-parchment">
        ← {campaign.name}
      </Link>
      <header className="rise flex flex-wrap items-end justify-between gap-6">
        <div className="flex min-w-0 flex-1 items-end gap-6">
          <PortraitPicker value={character.portrait} name={character.name} onChange={(portrait) => update((ch) => ({ ...ch, portrait }))} />
        <div className="min-w-0 flex-1">
          <p className="text-xs tracking-wider text-ember uppercase">{system.name}</p>
          <input
            aria-label="Nombre del personaje"
            className="rune-title mt-1 w-full bg-transparent text-4xl font-bold outline-none sm:text-5xl"
            defaultValue={character.name}
            onBlur={(e) => e.target.value.trim() && update((ch) => ({ ...ch, name: e.target.value.trim() }))}
          />
          <input
            aria-label="Concepto"
            className="mt-1 w-full bg-transparent text-lg text-mist outline-none"
            defaultValue={character.concept}
            placeholder="Concepto del personaje"
            onBlur={(e) => update((ch) => ({ ...ch, concept: e.target.value }))}
          />
        </div>
        </div>
        {last && <LastRoll key={last.n} roll={last.roll} />}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* En pantallas de PC la ficha se reparte en dos columnas. */}
        <div className="grid content-start items-start gap-6 xl:grid-cols-2">
          <div className="xl:col-span-2">
            <Resources system={system} character={character} update={update} />
          </div>
          {system.groups.map((g) => (
            <GroupSection key={g.id} groupId={g.id} label={g.label} system={system} character={character} update={update} onRoll={doRoll} />
          ))}
          <div className="xl:col-span-2">
            <Conditions system={system} character={character} update={update} />
          </div>
          <button onClick={remove} className="justify-self-start text-sm text-mist/70 hover:text-blood">
            Borrar personaje
          </button>
        </div>
        <div className="lg:sticky lg:top-6 lg:self-start">
          <RollLog log={campaign.log} onClear={() => actions.clearLog(campaign.id)} />
        </div>
      </div>
    </div>
  );
}

function PortraitPicker({
  value,
  name,
  onChange,
}: {
  value?: string;
  name: string;
  onChange: (id: string | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const src = portraitSrc(value);
  return (
    <div className="relative shrink-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="portrait-frame group block h-44 w-36"
        aria-label="Cambiar retrato"
        aria-expanded={open}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`Retrato de ${name}`} className="size-full object-cover object-top" />
        ) : (
          <span className="font-display flex size-full items-center justify-center text-5xl text-gold">
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-xs text-parchment opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          Cambiar retrato
        </span>
      </button>
      {open && (
        <div className="panel absolute top-full left-0 z-20 mt-2 flex gap-2 p-2">
          {PORTRAITS.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                onChange(p.id);
                setOpen(false);
              }}
              className={`portrait-frame h-24 w-20 ${value === p.id ? "ring-2 ring-teal" : ""}`}
              aria-label={p.label}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt="" className="size-full object-cover object-top" />
            </button>
          ))}
          <button
            onClick={() => {
              onChange(undefined);
              setOpen(false);
            }}
            className="portrait-frame font-display flex h-24 w-20 items-center justify-center text-sm text-mist"
          >
            Ninguno
          </button>
        </div>
      )}
    </div>
  );
}

function LastRoll({ roll }: { roll: SheetRoll }) {
  const tone = roll.success === undefined ? "text-gold" : roll.success ? "text-emerald-300" : "text-blood";
  return (
    <div className="panel roll-in flex items-center gap-4 px-5 py-3" style={{ animationDelay: "1.3s" }}>
      <span className={`font-display text-5xl tabular-nums ${tone}`}>{roll.result.total}</span>
      <span className="text-sm">
        <span className="block text-parchment">{roll.def.label}</span>
        <span className="block text-mist tabular-nums">
          <RollDetail text={describe(roll.result)} />
        </span>
        {roll.success !== undefined && (
          <span className={`block ${tone}`}>{roll.degree ?? (roll.success ? "Éxito" : "Fallo")}</span>
        )}
      </span>
    </div>
  );
}

type Update = (fn: (ch: Character) => Character) => void;

function Resources({ system, character, update }: { system: SystemPack; character: Character; update: Update }) {
  const max = computeResourceMax(system, character.values);
  if (system.resources.length === 0) return null;
  return (
    <section className="panel grid gap-5 p-6 sm:grid-cols-2">
      {system.resources.map((r) => {
        const m = Math.max(1, Math.round(max[r.id]));
        const cur = Math.min(character.current[r.id] ?? m, m);
        const set = (v: number) =>
          update((ch) => ({ ...ch, current: { ...ch.current, [r.id]: Math.max(0, Math.min(m, v)) } }));
        return (
          <div key={r.id}>
            <div className="flex items-baseline justify-between">
              <span className="font-display text-sm tracking-wide text-parchment">{r.label}</span>
              <span className="tabular-nums text-mist">
                <span className="font-display text-2xl text-parchment">{cur}</span> / {m}
              </span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full border border-edge bg-black/40">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{ width: `${(cur / m) * 100}%`, background: `linear-gradient(90deg, ${r.color ?? "#d9ad5b"}aa, ${r.color ?? "#d9ad5b"})` }}
              />
            </div>
            <div className="mt-3 flex gap-2">
              <button className="btn btn-ghost px-3 py-1" onClick={() => set(cur - 5)} aria-label={`${r.label} -5`}>−5</button>
              <button className="btn btn-ghost px-3 py-1" onClick={() => set(cur - 1)} aria-label={`${r.label} -1`}>−1</button>
              <button className="btn btn-ghost px-3 py-1" onClick={() => set(cur + 1)} aria-label={`${r.label} +1`}>+1</button>
              <button className="btn btn-ghost px-3 py-1" onClick={() => set(m)}>Llenar</button>
            </div>
          </div>
        );
      })}
    </section>
  );
}

function GroupSection({
  groupId,
  label,
  system,
  character,
  update,
  onRoll,
}: {
  groupId: string;
  label: string;
  system: SystemPack;
  character: Character;
  update: Update;
  onRoll: (rollId: string, variantId?: string) => void;
}) {
  const values = character.values;
  const derived = useMemo(() => computeDerived(system, values), [system, values]);
  const resolve = useMemo(() => makeResolver(system, values), [system, values]);

  const rolls = system.rolls.filter((r) => r.group === groupId);
  const rollToggles = new Set(rolls.map((r) => r.toggle).filter(Boolean));
  const rollShown = new Set(rolls.flatMap((r) => [r.modifier, r.target]).filter(Boolean));
  const numbers = system.inputs.filter((f) => f.group === groupId && f.kind === "number");
  const toggles = system.inputs.filter((f) => f.group === groupId && f.kind === "toggle" && !rollToggles.has(f.id));
  const chips = system.derived.filter((d) => d.group === groupId && !rollShown.has(d.id));

  const setValue = (fieldId: string, v: number) =>
    update((ch) => ({ ...ch, values: { ...ch.values, [fieldId]: v } }));

  const underNumbers = new Set(numbers.map((f) => f.showDerived).filter(Boolean));
  const visibleChips = chips.filter((d) => !underNumbers.has(d.id));

  return (
    <section className="panel p-6">
      <h2 className="font-display text-lg tracking-wide text-gold">{label}</h2>

      {numbers.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-3 2xl:grid-cols-4">
          {numbers.map((f) => {
            const mod = f.showDerived ? system.derived.find((d) => d.id === f.showDerived) : undefined;
            return (
              <label key={f.id} className="flex flex-col items-center rounded-xl border border-edge bg-black/25 p-3 text-center">
                <span className="text-xs tracking-wider text-mist uppercase">{f.abbr ?? f.label}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label={f.label}
                  className="font-display w-20 bg-transparent text-center text-3xl text-parchment outline-none"
                  value={values[f.id] ?? f.default}
                  min={f.min}
                  max={f.max}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (!Number.isNaN(n)) setValue(f.id, Math.max(f.min ?? -Infinity, Math.min(f.max ?? Infinity, n)));
                  }}
                />
                {mod && (
                  <span className="mt-1 rounded-full border border-gold-soft/50 px-2 text-sm text-gold tabular-nums">
                    {formatValue(derived[mod.id], mod.format)}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      )}

      {visibleChips.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {visibleChips.map((d) => (
              <span key={d.id} className="rounded-full border border-edge bg-black/25 px-3 py-1 text-sm">
                <span className="text-mist">{d.label}</span>{" "}
                <span className="font-display text-parchment tabular-nums">{formatValue(derived[d.id], d.format)}</span>
              </span>
            ))}
        </div>
      )}

      {toggles.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3">
          {toggles.map((f) => (
            <label key={f.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!values[f.id]} onChange={(e) => setValue(f.id, e.target.checked ? 1 : 0)} />
              {f.label}
            </label>
          ))}
        </div>
      )}

      {rolls.length > 0 && (
        <ul className="mt-4 divide-y divide-edge/60">
          {rolls.map((r) => {
            const shown = r.target
              ? `${Math.round(evaluate(r.target, resolve))}${r.success === "over" ? "+" : ""}`
              : r.modifier
                ? formatValue(evaluate(r.modifier, resolve), "signed")
                : r.dice;
            const toggle = r.toggle ? system.inputs.find((f) => f.id === r.toggle) : undefined;
            return (
              <li key={r.id} className="flex items-center gap-3 py-2">
                {toggle && (
                  <input
                    type="checkbox"
                    aria-label={toggle.label}
                    title={toggle.label}
                    checked={!!values[toggle.id]}
                    onChange={(e) => setValue(toggle.id, e.target.checked ? 1 : 0)}
                  />
                )}
                <span className="min-w-0 flex-1 truncate">{r.label}</span>
                <span className="font-display w-14 text-right text-gold tabular-nums">{shown}</span>
                <button className="btn px-3 py-1.5" onClick={() => onRoll(r.id)} aria-label={`Tirar ${r.label}`}>
                  Tirar
                </button>
                {r.variants?.map((v) => (
                  <button
                    key={v.id}
                    className="btn btn-ghost px-2.5 py-1.5"
                    onClick={() => onRoll(r.id, v.id)}
                    title={v.label}
                    aria-label={`Tirar ${r.label} con ${v.label.toLowerCase()}`}
                  >
                    {v.label.slice(0, 1)}
                  </button>
                ))}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Conditions({ system, character, update }: { system: SystemPack; character: Character; update: Update }) {
  const [open, setOpen] = useState<string | null>(null);
  if (system.conditions.length === 0) return null;
  const active = new Set(character.conditions);
  const toggle = (cid: string) =>
    update((ch) => ({
      ...ch,
      conditions: active.has(cid) ? ch.conditions.filter((c) => c !== cid) : [...ch.conditions, cid],
    }));
  const detail = system.conditions.find((c) => c.id === open);
  return (
    <section className="panel p-6">
      <h2 className="font-display text-lg tracking-wide text-gold">Estados</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {system.conditions.map((c) => (
          <button
            key={c.id}
            onClick={() => toggle(c.id)}
            onMouseEnter={() => setOpen(c.id)}
            onFocus={() => setOpen(c.id)}
            aria-pressed={active.has(c.id)}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              active.has(c.id) ? "border-ember bg-ember/20 text-parchment" : "border-edge text-mist hover:text-parchment"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p className="mt-3 min-h-12 text-sm text-mist">
        {detail ? (
          <>
            <span className="text-parchment">{detail.label}:</span> {detail.description}
          </>
        ) : (
          "Pasá el cursor por un estado para ver qué hace. Tocalo para activarlo."
        )}
      </p>
    </section>
  );
}
