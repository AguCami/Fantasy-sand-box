/**
 * Generador procedural de mazmorras.
 * La misma semilla produce siempre la misma mazmorra.
 */

export type Cell = 0 | 1; // 0 = roca, 1 = piso

export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Dungeon {
  seed: number;
  width: number;
  height: number;
  /** grid[y][x] */
  grid: Cell[][];
  rooms: Room[];
}

/** Generador pseudoaleatorio con semilla (mulberry32). */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DungeonOptions {
  width?: number;
  height?: number;
  roomAttempts?: number;
  minRoom?: number;
  maxRoom?: number;
}

export function generateDungeon(seed: number, opts: DungeonOptions = {}): Dungeon {
  const { width = 36, height = 26, roomAttempts = 60, minRoom = 4, maxRoom = 8 } = opts;
  const rand = seeded(seed);
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const grid: Cell[][] = Array.from({ length: height }, () => Array<Cell>(width).fill(0));
  const rooms: Room[] = [];

  const overlaps = (r: Room) =>
    rooms.some((o) => r.x - 1 < o.x + o.w && r.x + r.w + 1 > o.x && r.y - 1 < o.y + o.h && r.y + r.h + 1 > o.y);

  for (let i = 0; i < roomAttempts; i++) {
    const w = int(minRoom, maxRoom);
    const h = int(minRoom, maxRoom);
    const r: Room = { x: int(1, width - w - 2), y: int(1, height - h - 2), w, h };
    if (overlaps(r)) continue;
    rooms.push(r);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) grid[y][x] = 1;
  }

  const center = (r: Room) => ({ x: Math.floor(r.x + r.w / 2), y: Math.floor(r.y + r.h / 2) });
  const carveH = (x1: number, x2: number, y: number) => {
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) grid[y][x] = 1;
  };
  const carveV = (y1: number, y2: number, x: number) => {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) grid[y][x] = 1;
  };

  // Une cada sala con la más cercana de las ya conectadas: todo queda conectado.
  const connected = [0];
  for (let i = 1; i < rooms.length; i++) {
    const c = center(rooms[i]);
    let best = connected[0];
    let bestD = Infinity;
    for (const j of connected) {
      const o = center(rooms[j]);
      const d = Math.abs(o.x - c.x) + Math.abs(o.y - c.y);
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    }
    const o = center(rooms[best]);
    if (rand() < 0.5) {
      carveH(c.x, o.x, c.y);
      carveV(c.y, o.y, o.x);
    } else {
      carveV(c.y, o.y, c.x);
      carveH(c.x, o.x, o.y);
    }
    connected.push(i);
  }

  return { seed, width, height, grid, rooms };
}

/** Celdas de roca que tocan piso: ahí van las paredes. */
export function wallCells(d: Dungeon): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < d.height; y++) {
    for (let x = 0; x < d.width; x++) {
      if (d.grid[y][x]) continue;
      let touches = false;
      for (let dy = -1; dy <= 1 && !touches; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (d.grid[y + dy]?.[x + dx] === 1) {
            touches = true;
            break;
          }
        }
      }
      if (touches) out.push({ x, y });
    }
  }
  return out;
}

/** Cantidad de celdas de piso alcanzables desde (x, y). */
export function reachable(d: Dungeon, x: number, y: number): number {
  const seen = new Set<string>();
  const stack = [[x, y]];
  while (stack.length) {
    const [cx, cy] = stack.pop()!;
    const k = `${cx},${cy}`;
    if (seen.has(k) || d.grid[cy]?.[cx] !== 1) continue;
    seen.add(k);
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  return seen.size;
}

export type PropKind = "pillar" | "barrel" | "rubble";

export interface Decor {
  /** Celdas de piso inundadas. */
  water: Set<string>;
  props: { kind: PropKind; x: number; y: number; rot: number; scale: number }[];
}

export const cellKey = (x: number, y: number) => `${x},${y}`;

/** Ruido de valor suave (0..1) con semilla, para manchas orgánicas. */
function valueNoise(seed: number, scale: number) {
  const hash = (x: number, y: number) => {
    let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const fx = x / scale;
    const fy = y / scale;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = smooth(fx - x0);
    const ty = smooth(fy - y0);
    const a = hash(x0, y0) + (hash(x0 + 1, y0) - hash(x0, y0)) * tx;
    const b = hash(x0, y0 + 1) + (hash(x0 + 1, y0 + 1) - hash(x0, y0 + 1)) * tx;
    return a + (b - a) * ty;
  };
}

/**
 * Decora la mazmorra: agua estancada, columnas en salas grandes, barriles y escombros.
 * La primera sala queda libre (es donde aparece la compañía).
 */
export function decorate(d: Dungeon, wetness = 0.3): Decor {
  const rand = seeded(d.seed ^ 0x5eed);
  const noise = valueNoise(d.seed, 4.5);
  const water = new Set<string>();
  const props: Decor["props"] = [];
  const taken = new Set<string>();
  const start = d.rooms[0];
  const inStart = (x: number, y: number) =>
    !!start && x >= start.x && x < start.x + start.w && y >= start.y && y < start.y + start.h;

  d.rooms.forEach((r, i) => {
    if (i === 0) return;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (noise(x, y) < wetness) water.add(cellKey(x, y));
      }
    }
    // Columnas en las esquinas interiores de salas grandes.
    if (r.w >= 6 && r.h >= 6) {
      for (const [x, y] of [
        [r.x + 1, r.y + 1],
        [r.x + r.w - 2, r.y + 1],
        [r.x + 1, r.y + r.h - 2],
        [r.x + r.w - 2, r.y + r.h - 2],
      ]) {
        props.push({ kind: "pillar", x, y, rot: rand() * Math.PI, scale: 1 });
        taken.add(cellKey(x, y));
        water.delete(cellKey(x, y));
      }
    }
  });

  for (let y = 1; y < d.height - 1; y++) {
    for (let x = 1; x < d.width - 1; x++) {
      const k = cellKey(x, y);
      if (d.grid[y][x] !== 1 || taken.has(k) || water.has(k) || inStart(x, y)) continue;
      const nextToWall =
        d.grid[y - 1][x] === 0 || d.grid[y + 1][x] === 0 || d.grid[y][x - 1] === 0 || d.grid[y][x + 1] === 0;
      const roll = rand();
      if (nextToWall && roll < 0.05) {
        props.push({ kind: "barrel", x, y, rot: rand() * Math.PI, scale: 0.85 + rand() * 0.3 });
        taken.add(k);
      } else if (roll > 0.94) {
        props.push({ kind: "rubble", x, y, rot: rand() * Math.PI, scale: 0.6 + rand() * 0.6 });
        taken.add(k);
      }
    }
  }
  return { water, props };
}

export interface CaveOptions {
  width?: number;
  height?: number;
  /** Proporción inicial de roca (0..1). */
  fill?: number;
  steps?: number;
}

/**
 * Cueva orgánica por autómatas celulares: ruido aleatorio que se "erosiona"
 * hasta formar galerías. Se conserva solo la caverna conectada más grande.
 * Las "salas" son las cámaras más amplias (sirven para luces y para ubicar a la compañía).
 */
export function generateCave(seed: number, opts: CaveOptions = {}): Dungeon {
  // Algunas semillas dan cuevas chicas: se reintenta con variantes deterministas.
  let best: Dungeon | null = null;
  const area = (d: Dungeon) => d.grid.flat().filter((c) => c === 1).length;
  for (let attempt = 0; attempt < 12; attempt++) {
    const d = caveAttempt(seed, seed + attempt * 7919, opts);
    if (!best || area(d) > area(best)) best = d;
    if (area(d) >= d.width * d.height * 0.3) return d;
  }
  return best!;
}

function caveAttempt(seed: number, variant: number, opts: CaveOptions): Dungeon {
  const { width = 40, height = 28, fill = 0.45, steps = 6 } = opts;
  const rand = seeded(variant);
  let grid: Cell[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      x < 2 || y < 2 || x > width - 3 || y > height - 3 ? 0 : rand() < fill ? 0 : 1,
    ) as Cell[],
  );

  const rockAround = (g: Cell[][], x: number, y: number, r: number) => {
    let n = 0;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (!dx && !dy) continue;
        if ((g[y + dy]?.[x + dx] ?? 0) === 0) n++;
      }
    return n;
  };

  for (let s = 0; s < steps; s++) {
    grid = grid.map((row, y) =>
      row.map((_, x) => {
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return 0;
        // Roca si 5 o más de las 9 celdas del vecindario (incluida esta) son roca.
        const n1 = rockAround(grid, x, y, 1) + (grid[y][x] === 0 ? 1 : 0);
        // En las primeras pasadas también se cierran zonas demasiado abiertas.
        const n2 = s < 4 ? rockAround(grid, x, y, 2) + (grid[y][x] === 0 ? 1 : 0) : 99;
        return n1 >= 5 || n2 <= 2 ? 0 : 1;
      }) as Cell[],
    );
  }

  // Quedarse con la región conectada más grande.
  const label = Array.from({ length: height }, () => Array<number>(width).fill(-1));
  const regions: { x: number; y: number }[][] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (grid[y][x] !== 1 || label[y][x] !== -1) continue;
      const cells: { x: number; y: number }[] = [];
      const stack = [[x, y]];
      label[y][x] = regions.length;
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        cells.push({ x: cx, y: cy });
        for (const [nx, ny] of [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ]) {
          if (grid[ny]?.[nx] === 1 && label[ny][nx] === -1) {
            label[ny][nx] = regions.length;
            stack.push([nx, ny]);
          }
        }
      }
      regions.push(cells);
    }
  const main = regions.reduce((a, b) => (b.length > a.length ? b : a), [] as { x: number; y: number }[]);
  const mainId = main.length ? label[main[0].y][main[0].x] : -1;
  grid = grid.map((row, y) => row.map((c, x) => (c === 1 && label[y][x] === mainId ? 1 : 0)) as Cell[]);

  // Cámaras: centros con más espacio abierto alrededor, separados entre sí.
  const open = main
    .map(({ x, y }) => ({ x, y, space: 24 - rockAround(grid, x, y, 2) }))
    .sort((a, b) => b.space - a.space || a.y - b.y || a.x - b.x);
  const rooms: Room[] = [];
  for (const c of open) {
    if (rooms.length >= 8) break;
    if (rooms.some((r) => Math.abs(r.x + 1 - c.x) + Math.abs(r.y + 1 - c.y) < 8)) continue;
    rooms.push({ x: c.x - 1, y: c.y - 1, w: 3, h: 3 });
  }
  return { seed, width, height, grid, rooms };
}
