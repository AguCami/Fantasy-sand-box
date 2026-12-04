/**
 * Motor de dados genérico.
 *
 * Notación soportada (sin distinguir mayúsculas):
 *   2d6+3        dados + modificador
 *   1d20+1d4-2   varios grupos
 *   4d6kh3       quedarse con los 3 más altos (keep highest)
 *   2d20kl1      quedarse con el más bajo (keep lowest)
 *   d100         un dado de 100 caras (el 1 es opcional)
 *   dF           dado Fate (-1, 0, +1)
 */

export type Rng = () => number;

export interface DieResult {
  value: number;
  kept: boolean;
}

export interface DiceTerm {
  kind: "dice";
  sign: 1 | -1;
  count: number;
  sides: number | "F";
  keep?: { mode: "h" | "l"; n: number };
  results: DieResult[];
  subtotal: number;
}

export interface ConstTerm {
  kind: "const";
  sign: 1 | -1;
  value: number;
}

export type Term = DiceTerm | ConstTerm;

export interface RollResult {
  notation: string;
  terms: Term[];
  total: number;
}

const MAX_DICE = 200;
const MAX_SIDES = 1000;

const TERM_RE = /^(\d*)d(\d+|f)(?:k([hl])(\d+))?$/i;

export class DiceError extends Error {}

/** Divide "2d6+3-1d4" en partes con su signo. */
function tokenize(notation: string): { sign: 1 | -1; body: string }[] {
  const clean = notation.replace(/\s+/g, "");
  if (!clean) throw new DiceError("Tirada vacía");
  const parts: { sign: 1 | -1; body: string }[] = [];
  let sign: 1 | -1 = 1;
  let current = "";
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === "+" || ch === "-") {
      if (current) {
        parts.push({ sign, body: current });
        current = "";
      } else if (i !== 0) {
        throw new DiceError(`Operador repetido en "${notation}"`);
      }
      sign = ch === "-" ? -1 : 1;
    } else {
      current += ch;
    }
  }
  if (!current) throw new DiceError(`La tirada "${notation}" termina en un operador`);
  parts.push({ sign, body: current });
  return parts;
}

function rollDie(sides: number | "F", rng: Rng): number {
  if (sides === "F") return Math.floor(rng() * 3) - 1;
  return Math.floor(rng() * sides) + 1;
}

export function roll(notation: string, rng: Rng = Math.random): RollResult {
  const terms: Term[] = tokenize(notation).map(({ sign, body }) => {
    if (/^\d+$/.test(body)) {
      return { kind: "const", sign, value: Number(body) } satisfies ConstTerm;
    }
    const m = TERM_RE.exec(body);
    if (!m) throw new DiceError(`No entiendo "${body}"`);
    const count = m[1] === "" ? 1 : Number(m[1]);
    const sides: number | "F" = m[2].toLowerCase() === "f" ? "F" : Number(m[2]);
    if (count < 1 || count > MAX_DICE) throw new DiceError(`Cantidad de dados inválida: ${count}`);
    if (sides !== "F" && (sides < 2 || sides > MAX_SIDES)) {
      throw new DiceError(`Caras inválidas: d${sides}`);
    }
    let keep: DiceTerm["keep"];
    if (m[3]) {
      const n = Number(m[4]);
      if (n < 1 || n > count) throw new DiceError(`No se pueden conservar ${n} de ${count} dados`);
      keep = { mode: m[3].toLowerCase() as "h" | "l", n };
    }
    const values = Array.from({ length: count }, () => rollDie(sides, rng));
    const keptIdx = new Set<number>();
    if (keep) {
      const order = values
        .map((v, i) => ({ v, i }))
        .sort((a, b) => (keep!.mode === "h" ? b.v - a.v : a.v - b.v));
      order.slice(0, keep.n).forEach(({ i }) => keptIdx.add(i));
    } else {
      values.forEach((_, i) => keptIdx.add(i));
    }
    const results = values.map((value, i) => ({ value, kept: keptIdx.has(i) }));
    const subtotal = results.filter((r) => r.kept).reduce((a, r) => a + r.value, 0);
    return { kind: "dice", sign, count, sides, keep, results, subtotal } satisfies DiceTerm;
  });

  const total = terms.reduce(
    (acc, t) => acc + t.sign * (t.kind === "dice" ? t.subtotal : t.value),
    0,
  );
  return { notation, terms, total };
}

/** Agrega un modificador numérico a una notación: ("1d20", 3) -> "1d20+3". */
export function withModifier(notation: string, mod: number): string {
  if (!mod) return notation;
  return `${notation}${mod > 0 ? "+" : "-"}${Math.abs(mod)}`;
}

/** Texto corto del detalle: "[14, 3̶] + 5". */
export function describe(result: RollResult): string {
  return result.terms
    .map((t, i) => {
      const op = i === 0 ? (t.sign < 0 ? "-" : "") : t.sign < 0 ? " - " : " + ";
      if (t.kind === "const") return `${op}${t.value}`;
      const dice = t.results.map((r) => (r.kept ? `${r.value}` : `~${r.value}~`)).join(", ");
      return `${op}[${dice}]`;
    })
    .join("");
}
