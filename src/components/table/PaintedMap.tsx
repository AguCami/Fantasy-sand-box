"use client";

import { useTexture } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import type { Dungeon } from "@/engine/dungeon";

export interface PaintedMapInfo {
  /** Imagen pintada (vista cenital). */
  color: string;
  /** Mapa de alturas: blanco = roca alta, negro = piso. */
  height: string;
  /** Celdas que ocupa la imagen completa (incluye margen). */
  cellsX: number;
  cellsY: number;
  /** Desplazamiento de la grilla de juego dentro de la imagen, en celdas. */
  offsetX: number;
  offsetY: number;
  /** Altura máxima de la roca. */
  relief: number;
}

const SEGMENTS_PER_CELL = 8;

/** Ruido suave con dos octavas, para que la roca tenga picos y grietas. */
function rockNoise(x: number, y: number) {
  const hash = (ix: number, iy: number) => {
    let h = (ix * 374761393 + iy * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const octave = (fx: number, fy: number) => {
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = smooth(fx - x0);
    const ty = smooth(fy - y0);
    const a = hash(x0, y0) + (hash(x0 + 1, y0) - hash(x0, y0)) * tx;
    const b = hash(x0, y0 + 1) + (hash(x0 + 1, y0 + 1) - hash(x0, y0 + 1)) * tx;
    return a + (b - a) * ty;
  };
  return octave(x * 0.7, y * 0.7) * 0.65 + octave(x * 2.3, y * 2.3) * 0.35;
}

/** Lee el mapa de alturas a una grilla de valores 0..1. */
function readHeights(img: HTMLImageElement | ImageBitmap) {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  return {
    w: c.width,
    h: c.height,
    at: (u: number, v: number) => {
      const x = Math.min(c.width - 1, Math.max(0, Math.round(u * (c.width - 1))));
      const y = Math.min(c.height - 1, Math.max(0, Math.round(v * (c.height - 1))));
      return data[(y * c.width + x) * 4] / 255;
    },
  };
}

/**
 * Mapa pintado con IA convertido en terreno 3D: la roca se eleva como
 * geometría real (con normales), así recibe luz y proyecta sombras.
 */
export function PaintedMap({
  map,
  dungeon,
  selected,
  onMove,
}: {
  map: PaintedMapInfo;
  dungeon: Dungeon;
  selected: string | null;
  onMove: (id: string, x: number, y: number) => void;
}) {
  const [color, heightTex] = useTexture([map.color, map.height]);
  useLayoutEffect(() => {
    color.colorSpace = THREE.SRGBColorSpace;
    color.anisotropy = 8;
    color.needsUpdate = true;
  }, [color]);

  const geometry = useMemo(() => {
    const heights = readHeights(heightTex.image as HTMLImageElement);
    const g = new THREE.PlaneGeometry(map.cellsX, map.cellsY, map.cellsX * SEGMENTS_PER_CELL, map.cellsY * SEGMENTS_PER_CELL);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i);
      const v = 1 - uv.getY(i);
      const base = heights.at(u, v);
      if (base < 0.02) continue;
      // Pendiente pronunciada en el borde y cima irregular.
      const cliff = Math.pow(base, 0.6);
      const wx = pos.getX(i);
      const wy = pos.getY(i);
      const jag = 0.7 + rockNoise(wx, wy) * 0.6;
      pos.setZ(i, cliff * map.relief * jag);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, [heightTex, map]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);

  // Centro de la imagen respecto del centro de la grilla de juego.
  const cx = map.cellsX / 2 - map.offsetX - dungeon.width / 2;
  const cz = map.cellsY / 2 - map.offsetY - dungeon.height / 2;

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (!selected) return;
    e.stopPropagation();
    const x = Math.floor(e.point.x + dungeon.width / 2);
    const y = Math.floor(e.point.z + dungeon.height / 2);
    if (dungeon.grid[y]?.[x] === 1) onMove(selected, x, y);
  };

  return (
    <group>
      <mesh
        geometry={geometry}
        rotation-x={-Math.PI / 2}
        position={[cx, 0, cz]}
        receiveShadow
        castShadow
        onClick={click}
      >
        <meshStandardMaterial map={color} roughness={0.85} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[cx, -0.05, cz]}>
        <planeGeometry args={[map.cellsX + 40, map.cellsY + 40]} />
        <meshStandardMaterial color="#05070a" roughness={1} />
      </mesh>
    </group>
  );
}
