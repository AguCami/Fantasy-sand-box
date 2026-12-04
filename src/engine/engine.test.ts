import { describe, expect, it } from "vitest";
import { roll, DiceError, withModifier } from "./dice";
import { evaluate, FormulaError, dependencies } from "./formula";
import { computeDerived, defaultValues, performRoll, validatePack, type SystemPack } from "./system";
import { SYSTEMS } from "@/systems";
import { srd5 } from "@/systems/srd5";
import { percentil } from "@/systems/percentil";

/** Rng que devuelve valores fijos en orden (0..1). */
const seq = (...vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};
/** Valor de rng que produce la cara `face` en un dado de `sides`. */
const face = (f: number, sides: number) => (f - 0.5) / sides;

describe("dados", () => {
  it("suma dados y modificadores", () => {
    const r = roll("2d6+3", seq(face(4, 6), face(5, 6)));
    expect(r.total).toBe(12);
  });

  it("conserva los más altos y los más bajos", () => {
    expect(roll("2d20kh1", seq(face(7, 20), face(15, 20))).total).toBe(15);
    expect(roll("2d20kl1", seq(face(7, 20), face(15, 20))).total).toBe(7);
    expect(roll("4d6kh3", seq(face(1, 6), face(6, 6), face(3, 6), face(5, 6))).total).toBe(14);
  });

  it("acepta d100, dF y restas", () => {
    expect(roll("d100", seq(face(42, 100))).total).toBe(42);
    expect(roll("1d20-1d4-2", seq(face(10, 20), face(3, 4))).total).toBe(5);
    const f = roll("4dF", seq(0.1, 0.5, 0.9, 0.9));
    expect(f.total).toBe(1);
  });

  it("los resultados siempre están en rango", () => {
    for (let i = 0; i < 500; i++) {
      const t = roll("1d20").total;
      expect(t).toBeGreaterThanOrEqual(1);
      expect(t).toBeLessThanOrEqual(20);
    }
  });

  it("rechaza notación inválida", () => {
    for (const bad of ["", "2d", "d1", "1000d6", "2d6++1", "3d6kh4", "hola", "2d6+"]) {
      expect(() => roll(bad), bad).toThrow(DiceError);
    }
  });

  it("agrega modificadores", () => {
    expect(withModifier("1d20", 3)).toBe("1d20+3");
    expect(withModifier("1d20", -2)).toBe("1d20-2");
    expect(withModifier("1d20", 0)).toBe("1d20");
  });
});

describe("fórmulas", () => {
  it("respeta precedencia y funciones", () => {
    expect(evaluate("2 + 3 * 4", {})).toBe(14);
    expect(evaluate("floor((fue - 10) / 2)", { fue: 15 })).toBe(2);
    expect(evaluate("floor((fue - 10) / 2)", { fue: 7 })).toBe(-2);
    expect(evaluate("max(1, min(5, x))", { x: 9 })).toBe(5);
    expect(evaluate("if(x >= 10, 1, -1)", { x: 10 })).toBe(1);
    expect(evaluate("-x + 2", { x: 3 })).toBe(-1);
  });

  it("detecta errores", () => {
    expect(() => evaluate("1 +", {})).toThrow(FormulaError);
    expect(() => evaluate("y", {})).toThrow(FormulaError);
    expect(() => evaluate("alert(1)", {})).toThrow(FormulaError);
    expect(() => evaluate("1 / 0", {})).toThrow(FormulaError);
    expect(() => evaluate("2 2", {})).toThrow(FormulaError);
  });

  it("lista dependencias", () => {
    expect(dependencies("floor(a + b) * a").sort()).toEqual(["a", "b"]);
  });
});

describe("paquetes de sistema", () => {
  it.each(SYSTEMS.map((s) => [s.id, s] as const))("%s es válido", (_id, pack) => {
    expect(validatePack(pack)).toEqual([]);
  });

  it("SRD 5.2: modificadores y competencia", () => {
    const v = { ...defaultValues(srd5), fue: 16, des: 13, nivel: 5, comp_atletismo: 1, comp_salv_fue: 1 };
    const d = computeDerived(srd5, v);
    expect(d.mod_fue).toBe(3);
    expect(d.mod_des).toBe(1);
    expect(d.competencia).toBe(3);
    expect(d.hab_atletismo).toBe(6);
    expect(d.salv_fue).toBe(6);
    expect(d.hab_sigilo).toBe(1);
    expect(d.percepcion_pasiva).toBe(10);
    expect(computeDerived(srd5, { ...v, nivel: 17 }).competencia).toBe(6);
  });

  it("SRD 5.2: tirada con ventaja", () => {
    const v = { ...defaultValues(srd5), fue: 16 };
    const r = performRoll(srd5, v, "prueba_fue", "ventaja", seq(face(4, 20), face(17, 20)));
    expect(r.notation).toBe("2d20kh1+3");
    expect(r.result.total).toBe(20);
  });

  it("Percentil: éxito, grados y fallo", () => {
    const v = { ...defaultValues(percentil), sigilo: 60 };
    const crit = performRoll(percentil, v, "tirada_sigilo", undefined, seq(face(5, 100)));
    expect(crit.success).toBe(true);
    expect(crit.degree).toBe("Crítico");
    const dificil = performRoll(percentil, v, "tirada_sigilo", undefined, seq(face(25, 100)));
    expect(dificil.degree).toBe("Éxito difícil");
    const fallo = performRoll(percentil, v, "tirada_sigilo", undefined, seq(face(80, 100)));
    expect(fallo.success).toBe(false);
    expect(fallo.degree).toBeUndefined();
  });

  it("detecta ciclos y referencias rotas", () => {
    const broken: SystemPack = {
      ...percentil,
      derived: [
        { id: "a", label: "a", formula: "b + 1", group: "derivados" },
        { id: "b", label: "b", formula: "a + 1", group: "derivados" },
        { id: "c", label: "c", formula: "noexiste", group: "derivados" },
      ],
      resources: [],
      rolls: [],
    };
    const errors = validatePack(broken);
    expect(errors.some((e) => e.includes("Ciclo"))).toBe(true);
    expect(errors.some((e) => e.includes("noexiste"))).toBe(true);
  });
});
