/**
 * Paquetes de sistema: describen las reglas de un juego como datos.
 * La plataforma no sabe nada de ningún sistema en particular; todo
 * (ficha, cálculos, tiradas) sale de este formato.
 */

import { evaluate, FormulaError } from "./formula";
import { roll, withModifier, type RollResult, type Rng } from "./dice";

export interface License {
  name: string;
  url: string;
  /** Texto de atribución que hay que mostrar sí o sí. */
  attribution: string;
}

/** Campo que completa el jugador. */
export interface InputField {
  id: string;
  label: string;
  abbr?: string;
  kind: "number" | "toggle";
  default: number;
  min?: number;
  max?: number;
  group: string;
  /** Campo calculado que se muestra debajo (ej: modificador de la característica). */
  showDerived?: string;
}

/** Valor calculado a partir de otros. */
export interface DerivedField {
  id: string;
  label: string;
  formula: string;
  /** "signed" muestra +2 / -1. */
  format?: "plain" | "signed" | "percent";
  group: string;
}

/** Recurso con valor actual y máximo (vida, cordura, maná...). */
export interface Resource {
  id: string;
  label: string;
  max: string;
  color?: string;
}

export interface RollVariant {
  id: string;
  label: string;
  dice: string;
}

/** Una tirada que se puede hacer desde la ficha. */
export interface RollDef {
  id: string;
  label: string;
  group: string;
  dice: string;
  /** Se suma al resultado. */
  modifier?: string;
  /** Si existe, la tirada se compara contra este número. */
  target?: string;
  /** "under": éxito si total <= objetivo. "over": éxito si total >= objetivo. */
  success?: "under" | "over";
  /** Grados de éxito extra, evaluados con `total` y `target` disponibles. */
  degrees?: { label: string; when: string }[];
  variants?: RollVariant[];
  /** Casilla de la ficha que se muestra junto a la tirada (ej: competencia). */
  toggle?: string;
}

export interface Condition {
  id: string;
  label: string;
  description: string;
}

export interface SystemPack {
  id: string;
  name: string;
  version: string;
  description: string;
  license: License;
  /** Orden en que se muestran los grupos de la ficha. */
  groups: { id: string; label: string }[];
  inputs: InputField[];
  derived: DerivedField[];
  resources: Resource[];
  rolls: RollDef[];
  conditions: Condition[];
}

export type Values = Record<string, number>;

export function defaultValues(pack: SystemPack): Values {
  return Object.fromEntries(pack.inputs.map((f) => [f.id, f.default]));
}

/**
 * Devuelve una función que resuelve cualquier campo (de entrada o calculado),
 * con memo y detección de ciclos.
 */
export function makeResolver(pack: SystemPack, values: Values, extra: Values = {}) {
  const derived = new Map(pack.derived.map((d) => [d.id, d]));
  const inputs = new Map(pack.inputs.map((f) => [f.id, f]));
  const memo = new Map<string, number>();
  const visiting = new Set<string>();

  const resolve = (name: string): number => {
    if (name in extra) return extra[name];
    if (memo.has(name)) return memo.get(name)!;
    const d = derived.get(name);
    if (d) {
      if (visiting.has(name)) throw new FormulaError(`Ciclo de fórmulas en "${name}"`);
      visiting.add(name);
      const v = evaluate(d.formula, resolve);
      visiting.delete(name);
      memo.set(name, v);
      return v;
    }
    const f = inputs.get(name);
    if (f) return values[name] ?? f.default;
    throw new FormulaError(`Campo desconocido "${name}"`);
  };
  return resolve;
}

export function computeDerived(pack: SystemPack, values: Values): Values {
  const resolve = makeResolver(pack, values);
  return Object.fromEntries(pack.derived.map((d) => [d.id, resolve(d.id)]));
}

export function computeResourceMax(pack: SystemPack, values: Values): Values {
  const resolve = makeResolver(pack, values);
  return Object.fromEntries(pack.resources.map((r) => [r.id, evaluate(r.max, resolve)]));
}

export interface SheetRoll {
  def: RollDef;
  variant?: RollVariant;
  notation: string;
  result: RollResult;
  target?: number;
  success?: boolean;
  degree?: string;
}

export function performRoll(
  pack: SystemPack,
  values: Values,
  rollId: string,
  variantId?: string,
  rng?: Rng,
): SheetRoll {
  const def = pack.rolls.find((r) => r.id === rollId);
  if (!def) throw new Error(`Tirada desconocida "${rollId}"`);
  const variant = variantId ? def.variants?.find((v) => v.id === variantId) : undefined;
  const resolve = makeResolver(pack, values);
  const mod = def.modifier ? Math.round(evaluate(def.modifier, resolve)) : 0;
  const notation = withModifier(variant?.dice ?? def.dice, mod);
  const result = roll(notation, rng);

  let target: number | undefined;
  let success: boolean | undefined;
  let degree: string | undefined;
  if (def.target) {
    target = Math.round(evaluate(def.target, resolve));
    success = def.success === "over" ? result.total >= target : result.total <= target;
    if (def.degrees) {
      const scoped = makeResolver(pack, values, { total: result.total, target });
      degree = def.degrees.find((d) => evaluate(d.when, scoped))?.label;
    }
  }
  return { def, variant, notation, result, target, success, degree };
}

export function formatValue(v: number, format: DerivedField["format"] = "plain"): string {
  const n = Math.round(v);
  if (format === "signed") return n >= 0 ? `+${n}` : `${n}`;
  if (format === "percent") return `${n}%`;
  return `${n}`;
}

/** Revisa un paquete: ids únicos, fórmulas que se pueden evaluar, grupos existentes. */
export function validatePack(pack: SystemPack): string[] {
  const errors: string[] = [];
  const ids = [...pack.inputs.map((f) => f.id), ...pack.derived.map((d) => d.id)];
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) errors.push(`Id repetido: ${id}`);
    seen.add(id);
  }
  const groups = new Set(pack.groups.map((g) => g.id));
  for (const f of [...pack.inputs, ...pack.derived, ...pack.rolls]) {
    if (!groups.has(f.group)) errors.push(`Grupo desconocido "${f.group}" en ${f.id}`);
  }
  const values = defaultValues(pack);
  const resolve = makeResolver(pack, values, { total: 0, target: 0 });
  const tryEval = (label: string, src?: string) => {
    if (!src) return;
    try {
      evaluate(src, resolve);
    } catch (e) {
      errors.push(`${label}: ${(e as Error).message}`);
    }
  };
  pack.derived.forEach((d) => tryEval(d.id, d.formula));
  pack.resources.forEach((r) => tryEval(r.id, r.max));
  const inputIds = new Set(pack.inputs.map((f) => f.id));
  pack.inputs.forEach((f) => {
    if (f.showDerived && !pack.derived.some((d) => d.id === f.showDerived)) {
      errors.push(`${f.id}: campo calculado desconocido "${f.showDerived}"`);
    }
  });
  pack.rolls.forEach((r) => {
    if (r.toggle && !inputIds.has(r.toggle)) errors.push(`${r.id}: casilla desconocida "${r.toggle}"`);
    tryEval(`${r.id}.modifier`, r.modifier);
    tryEval(`${r.id}.target`, r.target);
    r.degrees?.forEach((d) => tryEval(`${r.id}.degree`, d.when));
    for (const n of [r.dice, ...(r.variants ?? []).map((v) => v.dice)]) {
      try {
        roll(n);
      } catch (e) {
        errors.push(`${r.id}: ${(e as Error).message}`);
      }
    }
  });
  return errors;
}
