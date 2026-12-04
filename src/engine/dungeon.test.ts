import { describe, expect, it } from "vitest";
import { generateDungeon, reachable, wallCells } from "./dungeon";

describe("mazmorras", () => {
  it("la misma semilla da la misma mazmorra", () => {
    expect(generateDungeon(42)).toEqual(generateDungeon(42));
    expect(generateDungeon(42).grid).not.toEqual(generateDungeon(43).grid);
  });

  it.each([1, 7, 42, 1234, 99999])("semilla %i: varias salas, todas conectadas", (seed) => {
    const d = generateDungeon(seed);
    expect(d.rooms.length).toBeGreaterThanOrEqual(4);
    const floor = d.grid.flat().filter((c) => c === 1).length;
    const r = d.rooms[0];
    expect(reachable(d, r.x, r.y)).toBe(floor);
    // El borde siempre es roca.
    expect(d.grid[0].every((c) => c === 0)).toBe(true);
    expect(d.grid[d.height - 1].every((c) => c === 0)).toBe(true);
    expect(wallCells(d).length).toBeGreaterThan(0);
  });
});
