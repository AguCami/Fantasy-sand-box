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
