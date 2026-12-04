/**
 * Evaluador de fórmulas seguro (sin eval) para los paquetes de sistema.
 *
 * Soporta: números, identificadores (campos de la ficha), + - * /,
 * paréntesis y funciones: floor, ceil, round, abs, min, max, if(cond, a, b).
 * Comparaciones: < <= > >= == != (devuelven 1 o 0).
 *
 * Ejemplo: floor((fue - 10) / 2)
 */

export type Scope = Record<string, number>;
export type Resolver = (name: string) => number;

export class FormulaError extends Error {}

type Tok =
  | { t: "num"; v: number }
  | { t: "id"; v: string }
  | { t: "op"; v: string }
  | { t: "(" }
  | { t: ")" }
  | { t: "," };

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
    } else if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      const v = Number(src.slice(i, j));
      if (Number.isNaN(v)) throw new FormulaError(`Número inválido en "${src}"`);
      out.push({ t: "num", v });
      i = j;
    } else if (/[a-zA-Z_]/.test(c)) {
      let j = i;
      while (j < src.length && /[a-zA-Z0-9_.]/.test(src[j])) j++;
      out.push({ t: "id", v: src.slice(i, j) });
      i = j;
    } else if (c === "(" || c === ")" || c === ",") {
      out.push({ t: c });
      i++;
    } else {
      const two = src.slice(i, i + 2);
      if (["<=", ">=", "==", "!="].includes(two)) {
        out.push({ t: "op", v: two });
        i += 2;
      } else if ("+-*/<>".includes(c)) {
        out.push({ t: "op", v: c });
        i++;
      } else {
        throw new FormulaError(`Carácter inesperado "${c}" en "${src}"`);
      }
    }
  }
  return out;
}

const FUNCS: Record<string, (...a: number[]) => number> = {
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  abs: Math.abs,
  min: Math.min,
  max: Math.max,
  if: (c, a, b) => (c ? a : b),
};

export function evaluate(src: string, resolve: Resolver | Scope): number {
  const lookup: Resolver =
    typeof resolve === "function"
      ? resolve
      : (name) => {
          if (!(name in resolve)) throw new FormulaError(`Campo desconocido "${name}"`);
          return resolve[name];
        };
  const toks = lex(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (...ops: string[]) => {
    const k = peek();
    return k?.t === "op" && ops.includes(k.v);
  };
  const expect = (t: Tok["t"]) => {
    if (peek()?.t !== t) throw new FormulaError(`Se esperaba "${t}" en "${src}"`);
    p++;
  };

  function comparison(): number {
    let l = additive();
    while (isOp("<", "<=", ">", ">=", "==", "!=")) {
      const op = (toks[p++] as { v: string }).v;
      const r = additive();
      l = Number(
        op === "<" ? l < r : op === "<=" ? l <= r : op === ">" ? l > r : op === ">=" ? l >= r : op === "==" ? l === r : l !== r,
      );
    }
    return l;
  }
  function additive(): number {
    let l = term();
    while (isOp("+", "-")) {
      const op = (toks[p++] as { v: string }).v;
      const r = term();
      l = op === "+" ? l + r : l - r;
    }
    return l;
  }
  function term(): number {
    let l = unary();
    while (isOp("*", "/")) {
      const op = (toks[p++] as { v: string }).v;
      const r = unary();
      if (op === "/" && r === 0) throw new FormulaError(`División por cero en "${src}"`);
      l = op === "*" ? l * r : l / r;
    }
    return l;
  }
  function unary(): number {
    if (isOp("-")) {
      p++;
      return -unary();
    }
    if (isOp("+")) {
      p++;
      return unary();
    }
    return primary();
  }
  function primary(): number {
    const k = peek();
    if (!k) throw new FormulaError(`Fórmula incompleta: "${src}"`);
    if (k.t === "num") {
      p++;
      return k.v;
    }
    if (k.t === "(") {
      p++;
      const v = comparison();
      expect(")");
      return v;
    }
    if (k.t === "id") {
      p++;
      if (peek()?.t === "(") {
        const fn = FUNCS[k.v];
        if (!fn) throw new FormulaError(`Función desconocida "${k.v}"`);
        p++;
        const args: number[] = [];
        if (peek()?.t !== ")") {
          args.push(comparison());
          while (peek()?.t === ",") {
            p++;
            args.push(comparison());
          }
        }
        expect(")");
        return fn(...args);
      }
      return lookup(k.v);
    }
    throw new FormulaError(`Token inesperado en "${src}"`);
  }

  const v = comparison();
  if (p !== toks.length) throw new FormulaError(`Sobra texto en "${src}"`);
  return v;
}

/** Identificadores que usa una fórmula (sin funciones). */
export function dependencies(src: string): string[] {
  const toks = lex(src);
  const deps = new Set<string>();
  toks.forEach((k, i) => {
    if (k.t === "id" && toks[i + 1]?.t !== "(") deps.add(k.v);
  });
  return [...deps];
}
