/**
 * Geometría de los dados 3D y cómo orientarlos para que muestren un valor.
 *
 * El resultado siempre lo decide el motor de reglas (src/engine/dice.ts);
 * el dado 3D solo actúa la tirada y termina con esa cara hacia arriba.
 */

import * as THREE from "three";
import type { RollResult } from "@/engine/dice";

export type DieKind = "d4" | "d6" | "d8" | "d10" | "d100" | "d12" | "d20" | "dF";

export interface DieFace {
  /** Vértices del polígono en orden antihorario visto desde afuera. */
  verts: THREE.Vector3[];
  normal: THREE.Vector3;
  center: THREE.Vector3;
  /** Valor de la cara (en el d4 los valores están en los vértices). */
  value: number;
}

export interface DieShape {
  kind: DieKind;
  vertices: THREE.Vector3[];
  faces: DieFace[];
  /** Solo d4: valor de cada vértice (el que queda arriba es el resultado). */
  vertexValues?: number[];
  /** Texto a imprimir para cada valor. */
  label: (value: number) => string;
  /** Tamaño en la mesa (radio circunscripto). */
  size: number;
}

const PHI = (1 + Math.sqrt(5)) / 2;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function d10Vertices() {
  // Trapezoedro pentagonal: dos polos y un anillo en zigzag.
  // La altura de los polos hace que cada cara (cometa) sea plana.
  const z = 0.105;
  const cos36 = Math.cos(Math.PI / 5);
  const h = (z * (1 + cos36)) / (1 - cos36);
  const out = [v(0, h, 0), v(0, -h, 0)];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    out.push(v(Math.cos(a), i % 2 ? -z : z, Math.sin(a)));
  }
  return out;
}

const VERTICES: Record<DieKind, () => THREE.Vector3[]> = {
  d4: () => [v(1, 1, 1), v(1, -1, -1), v(-1, 1, -1), v(-1, -1, 1)],
  d6: () => [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => v(x, y, z)))),
  dF: () => VERTICES.d6(),
  d8: () => [v(1, 0, 0), v(-1, 0, 0), v(0, 1, 0), v(0, -1, 0), v(0, 0, 1), v(0, 0, -1)],
  d10: d10Vertices,
  d100: d10Vertices,
  d12: () => {
    const out: THREE.Vector3[] = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) out.push(v(x, y, z));
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        out.push(v(0, a / PHI, b * PHI), v(a / PHI, b * PHI, 0), v(a * PHI, 0, b / PHI));
      }
    return out;
  },
  d20: () => {
    const out: THREE.Vector3[] = [];
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        out.push(v(0, a, b * PHI), v(a, b * PHI, 0), v(a * PHI, 0, b));
      }
    return out;
  },
};

/** Valores de las caras, ordenados para emparejar opuestas (primero con último). */
const VALUES: Record<DieKind, number[]> = {
  d4: [1, 2, 3, 4],
  d6: [1, 2, 3, 4, 5, 6],
  dF: [-1, -1, 0, 0, 1, 1],
  d8: [1, 2, 3, 4, 5, 6, 7, 8],
  d10: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  d100: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  d12: Array.from({ length: 12 }, (_, i) => i + 1),
  d20: Array.from({ length: 20 }, (_, i) => i + 1),
};

const SIZE: Record<DieKind, number> = { d4: 0.72, d6: 0.62, dF: 0.62, d8: 0.66, d10: 0.64, d100: 0.64, d12: 0.66, d20: 0.7 };

const LABEL: Record<DieKind, (n: number) => string> = {
  d4: String,
  d6: String,
  dF: (n) => (n > 0 ? "+" : n < 0 ? "−" : ""),
  d8: String,
  d10: String,
  d100: (n) => (n === 0 ? "00" : String(n * 10)),
  d12: String,
  d20: String,
};

/** Busca las caras de un poliedro convexo a partir de sus vértices. */
function hullFaces(verts: THREE.Vector3[]): { idx: number[]; normal: THREE.Vector3 }[] {
  const eps = 1e-6;
  const faces: { idx: number[]; normal: THREE.Vector3; d: number }[] = [];
  for (let a = 0; a < verts.length; a++)
    for (let b = a + 1; b < verts.length; b++)
      for (let c = b + 1; c < verts.length; c++) {
        const n = new THREE.Vector3().subVectors(verts[b], verts[a]).cross(new THREE.Vector3().subVectors(verts[c], verts[a]));
        if (n.lengthSq() < eps) continue;
        n.normalize();
        let d = n.dot(verts[a]);
        if (d < 0) {
          n.negate();
          d = -d;
        }
        if (verts.some((p) => n.dot(p) > d + eps)) continue;
        if (faces.some((f) => f.normal.distanceTo(n) < 1e-4)) continue;
        const idx = verts.map((p, i) => (Math.abs(n.dot(p) - d) < eps ? i : -1)).filter((i) => i >= 0);
        faces.push({ idx, normal: n, d });
      }
  // Ordenar los vértices de cada cara alrededor de su centro (antihorario desde afuera).
  return faces.map(({ idx, normal }) => {
    const center = idx.reduce((s, i) => s.add(verts[i]), new THREE.Vector3()).divideScalar(idx.length);
    const u = new THREE.Vector3().subVectors(verts[idx[0]], center).normalize();
    const w = new THREE.Vector3().crossVectors(normal, u);
    const angle = (i: number) => {
      const p = new THREE.Vector3().subVectors(verts[i], center);
      return Math.atan2(p.dot(w), p.dot(u));
    };
    return { idx: [...idx].sort((i, j) => angle(i) - angle(j)), normal };
  });
}

const cache = new Map<DieKind, DieShape>();

export function dieShape(kind: DieKind): DieShape {
  const hit = cache.get(kind);
  if (hit) return hit;
  const raw = VERTICES[kind]();
  const r = Math.max(...raw.map((p) => p.length()));
  const vertices = raw.map((p) => p.clone().divideScalar(r));
  const hull = hullFaces(vertices);
  const values = VALUES[kind];
  const faces: DieFace[] = hull.map(({ idx, normal }) => {
    const verts = idx.map((i) => vertices[i]);
    const center = verts.reduce((s, p) => s.clone().add(p), new THREE.Vector3()).divideScalar(verts.length);
    return { verts, normal, center, value: NaN };
  });

  let vertexValues: number[] | undefined;
  if (kind === "d4") {
    vertexValues = values.slice();
  } else {
    // Caras opuestas reciben valores emparejados (1↔20, 2↔19…), como un dado real.
    let lo = 0;
    let hi = values.length - 1;
    for (const f of faces) {
      if (!Number.isNaN(f.value)) continue;
      const opp = faces.find((g) => g !== f && Number.isNaN(g.value) && g.normal.dot(f.normal) < -0.999);
      f.value = values[lo++];
      if (opp) opp.value = values[hi--];
    }
  }
  const shape: DieShape = { kind, vertices, faces, vertexValues, label: LABEL[kind], size: SIZE[kind] };
  cache.set(kind, shape);
  return shape;
}

/** Dirección local que tiene que quedar hacia arriba para mostrar `value`. */
export function upDirection(shape: DieShape, value: number, pick = 0): THREE.Vector3 {
  if (shape.vertexValues) {
    const i = shape.vertexValues.indexOf(value);
    if (i < 0) throw new Error(`El ${shape.kind} no tiene ${value}`);
    return shape.vertices[i].clone().normalize();
  }
  const matches = shape.faces.filter((f) => f.value === value);
  if (!matches.length) throw new Error(`El ${shape.kind} no tiene ${value}`);
  return matches[pick % matches.length].normal.clone();
}

/** Rotación final del dado: el valor hacia arriba y un giro libre alrededor del eje vertical. */
export function restingQuaternion(shape: DieShape, value: number, yaw: number, pick = 0): THREE.Quaternion {
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(upDirection(shape, value, pick), up);
  return new THREE.Quaternion().setFromAxisAngle(up, yaw).multiply(q);
}

/** Valor que muestra el dado con esta orientación (el que queda arriba). */
export function readTop(shape: DieShape, q: THREE.Quaternion): number {
  const up = new THREE.Vector3(0, 1, 0);
  if (shape.vertexValues) {
    let best = 0;
    shape.vertices.forEach((p, i) => {
      if (p.clone().applyQuaternion(q).y > shape.vertices[best].clone().applyQuaternion(q).y) best = i;
    });
    return shape.vertexValues[best];
  }
  let best = shape.faces[0];
  for (const f of shape.faces) if (f.normal.clone().applyQuaternion(q).dot(up) > best.normal.clone().applyQuaternion(q).dot(up)) best = f;
  return best.value;
}

/** Altura del centro sobre la mesa cuando el dado descansa con esa rotación (radio 1). */
export function restHeight(shape: DieShape, q: THREE.Quaternion): number {
  return -Math.min(...shape.vertices.map((p) => p.clone().applyQuaternion(q).y));
}

export interface VisualDie {
  kind: DieKind;
  /** Cara que tiene que quedar arriba. */
  face: number;
  /** false si la regla lo descarta (ventaja, 4d6kh3…). */
  kept: boolean;
}

const KIND_BY_SIDES: Record<number, DieKind> = { 4: "d4", 6: "d6", 8: "d8", 10: "d10", 12: "d12", 20: "d20" };

/** Cuántos dados se tiran en 3D como máximo; el resto solo se anota. */
export const MAX_VISUAL_DICE = 12;

/** Traduce el resultado del motor a dados físicos para animar. */
export function diceFromResult(result: RollResult): VisualDie[] {
  const out: VisualDie[] = [];
  for (const t of result.terms) {
    if (t.kind !== "dice") continue;
    for (const r of t.results) {
      if (t.sides === "F") out.push({ kind: "dF", face: r.value, kept: r.kept });
      else if (t.sides === 100) {
        // Percentil: decenas (00–90) y unidades (0–9); 00 + 0 = 100.
        out.push({ kind: "d100", face: Math.floor(r.value / 10) % 10, kept: r.kept });
        out.push({ kind: "d10", face: r.value % 10, kept: r.kept });
      } else if (KIND_BY_SIDES[t.sides]) {
        out.push({ kind: KIND_BY_SIDES[t.sides], face: t.sides === 10 ? r.value % 10 : r.value, kept: r.kept });
      }
    }
  }
  return out.slice(0, MAX_VISUAL_DICE);
}
