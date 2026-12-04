import { describe, expect, it } from "vitest";
import { roll } from "@/engine/dice";
import { diceFromResult, dieShape, readTop, restHeight, restingQuaternion, type DieKind } from "./polyhedra";

const FACES: Record<DieKind, number> = { d4: 4, d6: 6, dF: 6, d8: 8, d10: 10, d100: 10, d12: 12, d20: 20 };

describe("dados 3D", () => {
  for (const kind of Object.keys(FACES) as DieKind[]) {
    it(`${kind}: cantidad de caras y cada valor queda arriba`, () => {
      const s = dieShape(kind);
      expect(s.faces).toHaveLength(FACES[kind]);
      const values = s.vertexValues ?? [...new Set(s.faces.map((f) => f.value))];
      for (const value of values) {
        const q = restingQuaternion(s, value, 1.234);
        expect(readTop(s, q)).toBe(value);
        expect(restHeight(s, q)).toBeGreaterThan(0.2);
      }
    });
  }

  it("las caras opuestas suman como en un dado real", () => {
    const s = dieShape("d20");
    for (const f of s.faces) {
      const opp = s.faces.find((g) => g.normal.dot(f.normal) < -0.999)!;
      expect(f.value + opp.value).toBe(21);
    }
  });

  it("traduce resultados del motor, incluido el percentil", () => {
    const seq = [0.999, 0.42];
    const r = roll("d100", () => seq.shift()!);
    expect(r.total).toBe(100);
    expect(diceFromResult(r)).toEqual([
      { kind: "d100", face: 0, kept: true },
      { kind: "d10", face: 0, kept: true },
    ]);
    const adv = roll("2d20kh1+5", () => 0.5);
    expect(diceFromResult(adv).map((d) => d.kept).sort()).toEqual([false, true]);
  });
});
