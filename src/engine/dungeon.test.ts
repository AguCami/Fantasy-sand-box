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

describe("decoración", () => {
  it("es determinista y deja libre la sala inicial", async () => {
    const { decorate, cellKey } = await import("./dungeon");
    const d = generateDungeon(42);
    const a = decorate(d);
    const b = decorate(d);
    expect([...a.water]).toEqual([...b.water]);
    expect(a.props).toEqual(b.props);
    const r = d.rooms[0];
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) {
        expect(a.water.has(cellKey(x, y))).toBe(false);
        expect(a.props.some((p) => p.x === x && p.y === y)).toBe(false);
      }
    // Todo lo decorado cae sobre piso.
    for (const p of a.props) expect(d.grid[p.y][p.x]).toBe(1);
  });
});

describe("cuevas", () => {
  it.each([1, 42, 1042, 777])("semilla %i: una sola caverna conectada y amplia", async (seed) => {
    const { generateCave } = await import("./dungeon");
    const d = generateCave(seed);
    expect(generateCave(seed)).toEqual(d);
    const floor = d.grid.flat().filter((c) => c === 1).length;
    expect(floor).toBeGreaterThan(d.width * d.height * 0.25);
    const r = d.rooms[0];
    expect(reachable(d, r.x + 1, r.y + 1)).toBe(floor);
    expect(d.rooms.length).toBeGreaterThanOrEqual(3);
  });
});
