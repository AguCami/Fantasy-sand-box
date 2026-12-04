"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { dieShape, restHeight, restingQuaternion, type DieKind, type DieShape, type VisualDie } from "./polyhedra";

export interface DiceThrow {
  /** Cambia en cada tirada para relanzar la animación. */
  id: number;
  dice: VisualDie[];
}

const CELL = 160;
const GOLD = "#f2c27a";
const UP = new THREE.Vector3(0, 1, 0);

/* ------------------------------------------------------------------ */
/* Texturas: cada cara se pinta en una celda de un atlas en canvas.    */
/* ------------------------------------------------------------------ */

let fontFamily = "Georgia, serif";

/** Espera a que Cinzel esté cargada para dibujar los números con ella. */
async function prepareFont() {
  const css = getComputedStyle(document.documentElement).getPropertyValue("--font-cinzel").trim();
  if (css) fontFamily = css;
  try {
    await document.fonts.load(`700 64px ${fontFamily}`);
  } catch {
    // si falla, el canvas usa la serif de respaldo
  }
}

interface FaceLayout {
  col: number;
  row: number;
  /** Ejes del plano de la cara: derecha y arriba. */
  right: THREE.Vector3;
  up: THREE.Vector3;
  center: THREE.Vector3;
  scale: number;
}

function layoutFaces(shape: DieShape) {
  const cols = Math.ceil(Math.sqrt(shape.faces.length));
  const rows = Math.ceil(shape.faces.length / cols);
  const faces: FaceLayout[] = shape.faces.map((f, i) => {
    // El número "mira" hacia el vértice más lejano (en el d10, la punta de la cometa).
    const far = f.verts.reduce((a, b) => (b.distanceTo(f.center) > a.distanceTo(f.center) + 1e-6 ? b : a));
    const up = far.clone().sub(f.center).normalize();
    const right = up.clone().cross(f.normal).normalize();
    const radius = Math.max(...f.verts.map((p) => p.distanceTo(f.center)));
    return { col: i % cols, row: Math.floor(i / cols), right, up, center: f.center, scale: 0.47 / radius };
  });
  return { cols, rows, faces };
}

/** Coordenadas de un punto de la cara dentro de su celda, en píxeles del canvas. */
function toCanvas(l: FaceLayout, p: THREE.Vector3): [number, number] {
  const d = p.clone().sub(l.center);
  return [(l.col + 0.5 + d.dot(l.right) * l.scale) * CELL, (l.row + 0.5 - d.dot(l.up) * l.scale) * CELL];
}

const FONT_SCALE: Record<DieKind, number> = { d4: 0.2, d6: 0.42, dF: 0.62, d8: 0.3, d10: 0.24, d100: 0.2, d12: 0.3, d20: 0.25 };

function drawAtlas(shape: DieShape, emissive: boolean) {
  const { cols, rows, faces } = layoutFaces(shape);
  const c = document.createElement("canvas");
  c.width = cols * CELL;
  c.height = rows * CELL;
  const g = c.getContext("2d")!;
  g.fillStyle = emissive ? "#000" : "#141a22";
  g.fillRect(0, 0, c.width, c.height);
  g.textAlign = "center";
  g.textBaseline = "middle";
  const size = FONT_SCALE[shape.kind] * CELL;

  shape.faces.forEach((f, i) => {
    const l = faces[i];
    const poly = f.verts.map((p) => toCanvas(l, p));
    const [cx, cy] = toCanvas(l, f.center);
    if (!emissive) {
      // Obsidiana con vetas: centro más claro y un filo dorado en los bordes.
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, CELL * 0.5);
      grad.addColorStop(0, "#2c3644");
      grad.addColorStop(0.7, "#161c25");
      grad.addColorStop(1, "#0c1016");
      g.fillStyle = grad;
      g.beginPath();
      poly.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(242,178,92,0.55)";
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = GOLD;
    } else {
      g.fillStyle = "#fff";
    }

    const text = (label: string, x: number, y: number, rot: number, px: number) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.font = `700 ${px}px ${fontFamily}`;
      g.fillText(label, 0, px * 0.06);
      // 6 y 9 llevan raya para no confundirlos.
      if ((label === "6" || label === "9") && shape.kind !== "d6") g.fillRect(-px * 0.22, px * 0.42, px * 0.44, px * 0.07);
      g.restore();
    };

    if (shape.kind === "dF") {
      // Fate: barras dibujadas (la tipografía no trae el signo menos).
      const w = CELL * 0.42;
      const h = CELL * 0.1;
      if (f.value !== 0) g.fillRect(cx - w / 2, cy - h / 2, w, h);
      if (f.value > 0) g.fillRect(cx - h / 2, cy - w / 2, h, w);
    } else if (shape.vertexValues) {
      // d4: un número en cada esquina, apuntando a su vértice.
      f.verts.forEach((p) => {
        const [vx, vy] = toCanvas(l, p);
        const x = cx + (vx - cx) * 0.56;
        const y = cy + (vy - cy) * 0.56;
        const value = shape.vertexValues![shape.vertices.indexOf(p)];
        text(shape.label(value), x, y, Math.atan2(vx - cx, cy - vy), size);
      });
    } else {
      text(shape.label(f.value), cx, cy, 0, size);
    }
  });

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = emissive ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { texture: t, cols, rows, faces };
}

interface DieAssets {
  geometry: THREE.BufferGeometry;
  map: THREE.Texture;
  glow: THREE.Texture;
}

const assets = new Map<DieKind, DieAssets>();

function dieAssets(kind: DieKind): DieAssets {
  const hit = assets.get(kind);
  if (hit) return hit;
  const shape = dieShape(kind);
  const color = drawAtlas(shape, false);
  const glow = drawAtlas(shape, true);
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  shape.faces.forEach((f, i) => {
    const l = color.faces[i];
    const uvOf = (p: THREE.Vector3) => {
      const [x, y] = toCanvas(l, p);
      return [x / (color.cols * CELL), 1 - y / (color.rows * CELL)];
    };
    for (let k = 1; k < f.verts.length - 1; k++) {
      for (const p of [f.verts[0], f.verts[k], f.verts[k + 1]]) {
        pos.push(p.x, p.y, p.z);
        nrm.push(f.normal.x, f.normal.y, f.normal.z);
        uv.push(...uvOf(p));
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const a = { geometry, map: color.texture, glow: glow.texture };
  assets.set(kind, a);
  return a;
}

/* ------------------------------------------------------------------ */
/* Sonido: un "clac" sintetizado en cada rebote.                       */
/* ------------------------------------------------------------------ */

let audio: AudioContext | null = null;

function clack(volume: number) {
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    const len = Math.floor(ctx.sampleRate * 0.05);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1800 + Math.random() * 1600;
    band.Q.value = 3;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(band).connect(gain).connect(ctx.destination);
    src.start();
  } catch {
    // sin audio disponible: los dados ruedan en silencio
  }
}

/* ------------------------------------------------------------------ */
/* Animación                                                           */
/* ------------------------------------------------------------------ */

interface Flight {
  die: VisualDie;
  start: THREE.Vector3;
  end: THREE.Vector3;
  target: THREE.Quaternion;
  axis: THREE.Vector3;
  spin: number;
  duration: number;
  delay: number;
  rest: number;
  scale: number;
  /** Destello para críticos y pifias del d20. */
  flash?: string;
}

function planThrow(dice: VisualDie[]): Flight[] {
  const cols = Math.min(dice.length, 4);
  const rows = Math.ceil(dice.length / cols);
  return dice.map((die, i) => {
    const shape = dieShape(die.kind);
    const col = i % cols;
    const row = Math.floor(i / cols);
    const end = new THREE.Vector3(
      1.2 + (col - (cols - 1) / 2) * 1.55 + (Math.random() - 0.5) * 0.35,
      0,
      0.4 + (row - (rows - 1) / 2) * 1.5 + (Math.random() - 0.5) * 0.35,
    );
    const start = new THREE.Vector3(9 + Math.random() * 2, 0, 4.5 + Math.random() * 1.5 - row * 0.4);
    const travel = end.clone().sub(start).setY(0).normalize();
    const axis = UP.clone().cross(travel).add(new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(0.5)).normalize();
    const target = restingQuaternion(shape, die.face, Math.random() * Math.PI * 2, Math.floor(Math.random() * 6));
    const scale = shape.size;
    let flash: string | undefined;
    if (die.kind === "d20" && die.kept && die.face === 20) flash = "#ffc46b";
    if (die.kind === "d20" && die.kept && die.face === 1) flash = "#ff3b4f";
    return {
      die,
      start,
      end,
      target,
      axis,
      spin: Math.PI * (5 + Math.random() * 3),
      duration: 1.25 + Math.random() * 0.35,
      delay: i * 0.05,
      rest: restHeight(shape, target) * scale,
      scale,
      flash,
    };
  });
}

/** Tiempo que tarda la tirada en asentarse por completo. */
const settleTime = (flights: Flight[]) => Math.max(...flights.map((f) => f.delay + f.duration));

function Die({ flight, clock, fade }: { flight: Flight; clock: React.RefObject<number>; fade: React.RefObject<number> }) {
  const { geometry, map, glow } = dieAssets(flight.die.kind);
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const bounces = useRef(0);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const spinQ = useMemo(() => new THREE.Quaternion(), []);

  useFrame(() => {
    const m = mesh.current;
    if (!m || !mat.current) return;
    const t = clock.current - flight.delay;
    const p = THREE.MathUtils.clamp(t / flight.duration, 0, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    m.position.lerpVectors(flight.start, flight.end, ease);
    // Tres rebotes cada vez más bajos.
    m.position.y = flight.rest + 2.4 * Math.pow(1 - p, 2) * Math.abs(Math.sin(Math.PI * (0.5 + 3 * p)));
    const hits = Math.floor(3 * p + 0.5);
    if (hits > bounces.current && p < 1) {
      bounces.current = hits;
      clack(0.22 / hits);
    }
    // Giro que se frena hasta caer justo en la cara del resultado.
    spinQ.setFromAxisAngle(flight.axis, flight.spin * Math.pow(1 - p, 2.2));
    q.copy(spinQ).multiply(flight.target);
    m.quaternion.copy(q);

    const settled = p >= 1;
    const dim = settled && !flight.die.kept ? Math.min(1, (t - flight.duration) * 3) : 0;
    const opacity = 1 - fade.current;
    mat.current.opacity = opacity * (1 - dim * 0.45);
    mat.current.color.setScalar(1 - dim * 0.6);
    const pulse = settled ? Math.exp(-(t - flight.duration) * 2.5) : 0;
    mat.current.emissiveIntensity = (flight.die.kept ? 0.55 : 0.55 * (1 - dim)) + pulse * (flight.flash ? 3 : 0.8);
    if (light.current) light.current.intensity = flight.flash ? pulse * 25 * opacity : 0;
  });

  return (
    <group>
      <mesh ref={mesh} geometry={geometry} scale={flight.scale} position={flight.start} castShadow>
        <meshStandardMaterial
          ref={mat}
          map={map}
          emissiveMap={glow}
          emissive={flight.flash ?? "#ffb455"}
          roughness={0.32}
          metalness={0.25}
          transparent
        />
      </mesh>
      {flight.flash && <pointLight ref={light} position={[flight.end.x, 1.2, flight.end.z]} color={flight.flash} distance={6} intensity={0} />}
    </group>
  );
}

function Throw({ roll, onDone }: { roll: DiceThrow; onDone: () => void }) {
  const flights = useMemo(() => planThrow(roll.dice), [roll]);
  // Reloj propio con pasos acotados: si un cuadro se traba (compilar shaders),
  // la animación se demora en vez de saltar directo al final.
  const clock = useRef(0);
  const fade = useRef(0);
  const done = useRef(false);

  useFrame((_, dt) => {
    clock.current += Math.min(dt, 1 / 30);
    // Los dados quedan a la vista un rato y después se desvanecen.
    const age = clock.current - settleTime(flights) - 3.2;
    fade.current = THREE.MathUtils.clamp(age / 0.7, 0, 1);
    if (fade.current >= 1 && !done.current) {
      done.current = true;
      onDone();
    }
  });

  return (
    <>
      {flights.map((f, i) => (
        <Die key={i} flight={f} clock={clock} fade={fade} />
      ))}
    </>
  );
}

/**
 * Capa transparente sobre toda la pantalla donde ruedan los dados.
 * No bloquea los clics: se puede seguir usando la página debajo.
 */
export default function DiceTray({ roll }: { roll: DiceThrow | null }) {
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState<DiceThrow | null>(null);

  useEffect(() => {
    prepareFont().then(() => setReady(true));
  }, []);

  useEffect(() => {
    if (roll?.dice.length) setVisible(roll);
  }, [roll]);

  if (!ready || !visible) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50" aria-hidden>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 13, 7.5], fov: 32 }}
        gl={{ alpha: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
        onCreated={({ camera }) => camera.lookAt(0, 0, 0.6)}
        style={{ pointerEvents: "none" }}
      >
        <ambientLight intensity={0.55} color="#9fb7c4" />
        <directionalLight
          position={[-5, 12, 4]}
          intensity={2.2}
          color="#ffe2b8"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-12}
          shadow-camera-right={12}
          shadow-camera-top={8}
          shadow-camera-bottom={-8}
        />
        <pointLight position={[6, 3, -3]} intensity={18} color="#3cc8b9" distance={16} />
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[60, 40]} />
          <shadowMaterial opacity={0.45} />
        </mesh>
        <Throw key={visible.id} roll={visible} onDone={() => setVisible((v) => (v?.id === visible.id ? null : v))} />
      </Canvas>
    </div>
  );
}
