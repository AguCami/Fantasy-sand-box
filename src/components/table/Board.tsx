"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { cellKey, decorate, wallCells, type Decor, type Dungeon } from "@/engine/dungeon";

export const WALL_H = 1.1;
const FLOOR_UV = 1 / 3; // la textura de piso cubre 3×3 celdas
const WALL_UV = 1 / 2;

/** Acumula quads en una sola geometría (una llamada de dibujo por material). */
class QuadBuilder {
  pos: number[] = [];
  nrm: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];

  /** v: 4 esquinas en orden antihorario visto desde la normal. */
  quad(v: number[][], n: number[], uvs: number[][], shade: number[]) {
    const base = this.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      this.pos.push(...v[i]);
      this.nrm.push(...n);
      this.uv.push(...uvs[i]);
      this.col.push(shade[i], shade[i], shade[i]);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

function buildBoard(d: Dungeon, decor: Decor) {
  const ox = -d.width / 2;
  const oz = -d.height / 2;
  const isFloor = (x: number, y: number) => d.grid[y]?.[x] === 1;
  const walls = wallCells(d);
  const wallSet = new Set(walls.map((w) => cellKey(w.x, w.y)));
  const isWall = (x: number, y: number) => wallSet.has(cellKey(x, y));

  // Oclusión ambiental barata: cada vértice se oscurece según las paredes que lo rodean.
  const ao = (vx: number, vy: number) => {
    let n = 0;
    for (const [cx, cy] of [
      [vx - 1, vy - 1],
      [vx, vy - 1],
      [vx - 1, vy],
      [vx, vy],
    ]) {
      if (!isFloor(cx, cy)) n++;
    }
    return 1 - n * 0.17;
  };

  const floor = new QuadBuilder();
  const bed = new QuadBuilder();
  const water = new QuadBuilder();
  const sides = new QuadBuilder();
  const tops = new QuadBuilder();

  const flat = (b: QuadBuilder, x: number, y: number, h: number, shade: (vx: number, vy: number) => number) => {
    const corners = [
      [x, y + 1],
      [x + 1, y + 1],
      [x + 1, y],
      [x, y],
    ];
    b.quad(
      corners.map(([cx, cy]) => [cx + ox, h, cy + oz]),
      [0, 1, 0],
      corners.map(([cx, cy]) => [(cx + ox) * FLOOR_UV, -(cy + oz) * FLOOR_UV]),
      corners.map(([cx, cy]) => shade(cx, cy)),
    );
  };

  d.grid.forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c) return;
      if (decor.water.has(cellKey(x, y))) {
        flat(bed, x, y, -0.22, (vx, vy) => ao(vx, vy) * 0.55);
        flat(water, x, y, -0.07, () => 1);
      } else {
        flat(floor, x, y, 0, ao);
      }
    }),
  );

  // Toda la roca es una masa sólida: tapas oscuras, más claras junto a los pasillos.
  d.grid.forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c) flat(tops, x, y, WALL_H, () => (isWall(x, y) ? 0.42 : 0.2));
    }),
  );

  for (const { x, y } of walls) {
    // Caras laterales solo hacia el piso (las que se ven).
    const faces: { dx: number; dy: number; v: number[][]; n: number[]; along: "x" | "z" }[] = [
      { dx: 0, dy: 1, n: [0, 0, 1], along: "x", v: [[x, y + 1], [x + 1, y + 1]] },
      { dx: 0, dy: -1, n: [0, 0, -1], along: "x", v: [[x + 1, y], [x, y]] },
      { dx: 1, dy: 0, n: [1, 0, 0], along: "z", v: [[x + 1, y + 1], [x + 1, y]] },
      { dx: -1, dy: 0, n: [-1, 0, 0], along: "z", v: [[x, y], [x, y + 1]] },
    ];
    for (const f of faces) {
      const nx = x + f.dx;
      const ny = y + f.dy;
      if (!isFloor(nx, ny) || isWall(nx, ny)) continue;
      const bottom = decor.water.has(cellKey(nx, ny)) ? -0.22 : 0;
      const [a, b] = f.v;
      const u = (p: number[]) => (f.along === "x" ? p[0] + ox : p[1] + oz) * WALL_UV;
      sides.quad(
        [
          [a[0] + ox, bottom, a[1] + oz],
          [b[0] + ox, bottom, b[1] + oz],
          [b[0] + ox, WALL_H, b[1] + oz],
          [a[0] + ox, WALL_H, a[1] + oz],
        ],
        f.n,
        [
          [u(a), bottom * WALL_UV],
          [u(b), bottom * WALL_UV],
          [u(b), WALL_H * WALL_UV],
          [u(a), WALL_H * WALL_UV],
        ],
        [0.45, 0.45, 1, 1],
      );
    }
  }

  return {
    floor: floor.build(),
    bed: bed.build(),
    water: water.build(),
    sides: sides.build(),
    tops: tops.build(),
  };
}

export function Board({
  dungeon,
  selected,
  onMove,
}: {
  dungeon: Dungeon;
  selected: string | null;
  onMove: (id: string, x: number, y: number) => void;
}) {
  const [floorTex, wallTex, waterTex] = useTexture(["/art/tex/piso.webp", "/art/tex/pared.webp", "/art/tex/agua.webp"]);
  useLayoutEffect(() => {
    for (const t of [floorTex, wallTex, waterTex]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
    }
  }, [floorTex, wallTex, waterTex]);

  const decor = useMemo(() => decorate(dungeon), [dungeon]);
  const geo = useMemo(() => buildBoard(dungeon, decor), [dungeon, decor]);
  useLayoutEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  useFrame((_, dt) => {
    waterTex.offset.x += dt * 0.012;
    waterTex.offset.y += dt * 0.007;
  });

  const blocked = useMemo(() => new Set(decor.props.filter((p) => p.kind === "pillar").map((p) => cellKey(p.x, p.y))), [decor]);

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (!selected) return;
    e.stopPropagation();
    const x = Math.floor(e.point.x + dungeon.width / 2);
    const y = Math.floor(e.point.z + dungeon.height / 2);
    if (dungeon.grid[y]?.[x] === 1 && !blocked.has(cellKey(x, y))) onMove(selected, x, y);
  };

  return (
    <group>
      <mesh geometry={geo.floor} receiveShadow onClick={click}>
        <meshStandardMaterial map={floorTex} vertexColors roughness={0.92} />
      </mesh>
      <mesh geometry={geo.bed} receiveShadow>
        <meshStandardMaterial map={floorTex} vertexColors roughness={1} />
      </mesh>
      <mesh geometry={geo.water} onClick={click}>
        <meshStandardMaterial
          map={waterTex}
          transparent
          opacity={0.78}
          roughness={0.12}
          metalness={0.25}
          emissive="#0e5a5a"
          emissiveIntensity={0.2}
        />
      </mesh>
      <mesh geometry={geo.sides} castShadow receiveShadow>
        <meshStandardMaterial map={wallTex} vertexColors roughness={0.95} />
      </mesh>
      <mesh geometry={geo.tops} castShadow receiveShadow>
        <meshStandardMaterial map={floorTex} vertexColors roughness={1} />
      </mesh>
      <Props decor={decor} dungeon={dungeon} wallTex={wallTex} />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.3, 0]} receiveShadow>
        <planeGeometry args={[dungeon.width + 30, dungeon.height + 30]} />
        <meshStandardMaterial color="#06090b" roughness={1} />
      </mesh>
    </group>
  );
}

function Props({ decor, dungeon, wallTex }: { decor: Decor; dungeon: Dungeon; wallTex: THREE.Texture }) {
  const at = (x: number, y: number) => [x - dungeon.width / 2 + 0.5, 0, y - dungeon.height / 2 + 0.5] as const;
  return (
    <>
      {decor.props.map((p, i) => {
        const [px, , pz] = at(p.x, p.y);
        if (p.kind === "pillar") {
          return (
            <group key={i} position={[px, 0, pz]} rotation-y={p.rot}>
              <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.8, 0.16, 0.8]} />
                <meshStandardMaterial map={wallTex} color="#8a96a0" roughness={0.9} />
              </mesh>
              <mesh position={[0, WALL_H * 0.6, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.26, 0.3, WALL_H * 1.1, 10]} />
                <meshStandardMaterial map={wallTex} color="#a9b4bc" roughness={0.9} />
              </mesh>
              <mesh position={[0, WALL_H * 1.2, 0]} castShadow>
                <boxGeometry args={[0.7, 0.14, 0.7]} />
                <meshStandardMaterial map={wallTex} color="#8a96a0" roughness={0.9} />
              </mesh>
            </group>
          );
        }
        if (p.kind === "barrel") {
          return (
            <group key={i} position={[px, 0, pz]} rotation-y={p.rot} scale={p.scale}>
              <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.24, 0.21, 0.6, 14]} />
                <meshStandardMaterial color="#7a5235" roughness={0.8} />
              </mesh>
              {[0.12, 0.48].map((h) => (
                <mesh key={h} position={[0, h, 0]}>
                  <torusGeometry args={[0.235, 0.018, 6, 20]} />
                  <meshStandardMaterial color="#2b2b2e" metalness={0.7} roughness={0.4} />
                </mesh>
              ))}
            </group>
          );
        }
        return (
          <group key={i} position={[px, 0, pz]} rotation-y={p.rot} scale={p.scale}>
            {[
              [0, 0.1, 0, 0.18],
              [0.2, 0.07, 0.12, 0.12],
              [-0.15, 0.06, 0.18, 0.1],
            ].map(([x, y, z, r], j) => (
              <mesh key={j} position={[x, y, z]} rotation={[j, j * 2, 0]} castShadow receiveShadow>
                <dodecahedronGeometry args={[r, 0]} />
                <meshStandardMaterial map={wallTex} color="#9aa5ad" roughness={1} />
              </mesh>
            ))}
          </group>
        );
      })}
    </>
  );
}
