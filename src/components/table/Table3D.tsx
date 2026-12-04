"use client";

import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Billboard, OrbitControls, Sparkles, useTexture } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded, wallCells, type Dungeon } from "@/engine/dungeon";

export interface Token {
  id: string;
  name: string;
  x: number;
  y: number;
  portrait?: string;
  color: string;
}

interface Props {
  dungeon: Dungeon;
  tokens: Token[];
  selected: string | null;
  onSelect: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
}

/** Celda de la grilla → posición en el mundo. */
const toWorld = (d: Dungeon, x: number, y: number) => new THREE.Vector3(x - d.width / 2 + 0.5, 0, y - d.height / 2 + 0.5);

export default function Table3D(props: Props) {
  const { dungeon } = props;
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [-6, 14, 13], fov: 42 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
    >
      <color attach="background" args={["#070a0d"]} />
      <fog attach="fog" args={["#0b1216", 22, 48]} />
      <hemisphereLight args={["#5f9aa3", "#2a1a20", 1.1]} />
      <directionalLight
        position={[-10, 20, 6]}
        intensity={0.9}
        color="#9cc4d2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />
      <Board {...props} />
      <RoomLights dungeon={dungeon} />
      {props.tokens.map((t) => (
        <Standee
          key={t.id}
          token={t}
          target={toWorld(dungeon, t.x, t.y)}
          selected={props.selected === t.id}
          onSelect={() => props.onSelect(t.id)}
        />
      ))}
      <Sparkles count={70} scale={[dungeon.width, 4, dungeon.height]} position={[0, 2, 0]} size={2.5} speed={0.25} color="#ffb070" opacity={0.6} />
      <OrbitControls
        makeDefault
        target={[0, 0, 0]}
        minDistance={8}
        maxDistance={42}
        maxPolarAngle={1.15}
        enableDamping
      />
      <EffectComposer>
        <Bloom intensity={0.9} luminanceThreshold={0.6} luminanceSmoothing={0.3} mipmapBlur />
        <Vignette offset={0.25} darkness={0.75} />
      </EffectComposer>
    </Canvas>
  );
}

/** Pisos y paredes como instancias (una sola llamada de dibujo cada uno). */
function Board({ dungeon, selected, onMove }: Props) {
  const floorRef = useRef<THREE.InstancedMesh>(null);
  const wallRef = useRef<THREE.InstancedMesh>(null);

  const floors = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    dungeon.grid.forEach((row, y) => row.forEach((c, x) => c && out.push({ x, y })));
    return out;
  }, [dungeon]);
  const walls = useMemo(() => wallCells(dungeon), [dungeon]);

  useLayoutEffect(() => {
    const rand = seeded(dungeon.seed + 7);
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    const stone = new THREE.Color("#7a6f62");
    floors.forEach(({ x, y }, i) => {
      const p = toWorld(dungeon, x, y);
      m.makeTranslation(p.x, -0.1 + rand() * 0.04, p.z);
      floorRef.current!.setMatrixAt(i, m);
      c.copy(stone).offsetHSL((rand() - 0.5) * 0.04, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.12);
      floorRef.current!.setColorAt(i, c);
    });
    floorRef.current!.instanceMatrix.needsUpdate = true;
    if (floorRef.current!.instanceColor) floorRef.current!.instanceColor.needsUpdate = true;

    const rock = new THREE.Color("#3a4047");
    const s = new THREE.Vector3();
    const q = new THREE.Quaternion();
    walls.forEach(({ x, y }, i) => {
      const p = toWorld(dungeon, x, y);
      const h = 0.7 + rand() * 0.35;
      s.set(1, h, 1);
      m.compose(new THREE.Vector3(p.x, h / 2 - 0.1, p.z), q, s);
      wallRef.current!.setMatrixAt(i, m);
      c.copy(rock).offsetHSL(0, 0, (rand() - 0.5) * 0.08);
      wallRef.current!.setColorAt(i, c);
    });
    wallRef.current!.instanceMatrix.needsUpdate = true;
    if (wallRef.current!.instanceColor) wallRef.current!.instanceColor.needsUpdate = true;
  }, [dungeon, floors, walls]);

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (!selected || e.instanceId === undefined) return;
    e.stopPropagation();
    const { x, y } = floors[e.instanceId];
    onMove(selected, x, y);
  };

  return (
    <group>
      <instancedMesh
        key={`f${dungeon.seed}`}
        ref={floorRef}
        args={[undefined, undefined, floors.length]}
        receiveShadow
        onClick={click}
      >
        <boxGeometry args={[0.96, 0.2, 0.96]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
      <instancedMesh key={`w${dungeon.seed}`} ref={wallRef} args={[undefined, undefined, walls.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
      {/* Base oscura debajo de todo */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.25, 0]} receiveShadow>
        <planeGeometry args={[dungeon.width + 20, dungeon.height + 20]} />
        <meshStandardMaterial color="#0b0f12" roughness={1} />
      </mesh>
    </group>
  );
}

/** Una vela con luz cálida por sala y un círculo rúnico mágico en la sala más grande. */
function RoomLights({ dungeon }: { dungeon: Dungeon }) {
  const rooms = dungeon.rooms.slice(0, 10);
  const biggest = [...dungeon.rooms].sort((a, b) => b.w * b.h - a.w * a.h)[0];
  const rune = biggest ? toWorld(dungeon, biggest.x + biggest.w / 2 - 0.5, biggest.y + biggest.h / 2 - 0.5) : null;
  return (
    <>
      {rooms.map((r, i) => {
        const p = toWorld(dungeon, r.x + 0.2, r.y + 0.2);
        return <Candle key={i} position={[p.x, 0, p.z]} phase={i * 1.7} />;
      })}
      {rune && <RuneCircle position={[rune.x, 0.02, rune.z]} />}
    </>
  );
}

function Candle({ position, phase }: { position: [number, number, number]; phase: number }) {
  const light = useRef<THREE.PointLight>(null);
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 8 + phase;
    const f = 1 + Math.sin(t) * 0.08 + Math.sin(t * 2.3) * 0.05;
    if (light.current) light.current.intensity = 9 * f;
    if (flame.current) flame.current.scale.setScalar(f);
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.08, 0.5, 10]} />
        <meshStandardMaterial color="#e8dcc0" roughness={0.6} />
      </mesh>
      <mesh ref={flame} position={[0, 0.56, 0]}>
        <sphereGeometry args={[0.06, 10, 10]} />
        <meshBasicMaterial color={[4, 2, 0.6]} toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[0, 0.8, 0]} color="#ff9a4a" distance={9} decay={1.6} />
    </group>
  );
}

function RuneCircle({ position }: { position: [number, number, number] }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ring.current) ring.current.rotation.z = clock.elapsedTime * 0.3;
  });
  return (
    <group position={position}>
      <mesh ref={ring} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.2, 1.32, 6, 1]} />
        <meshBasicMaterial color={[3, 0.6, 2]} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.7, 0.76, 48]} />
        <meshBasicMaterial color={[0.5, 2.5, 2.2]} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 0.6, 0]} color="#e050a8" intensity={6} distance={6} decay={1.5} />
    </group>
  );
}

/** Miniatura de cartón con retrato, sobre una base redonda. Se desliza al moverse. */
function Standee({
  token,
  target,
  selected,
  onSelect,
}: {
  token: Token;
  target: THREE.Vector3;
  selected: boolean;
  onSelect: () => void;
}) {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    g.position.lerp(target, 1 - Math.exp(-dt * 8));
    const moving = g.position.distanceTo(target) > 0.02;
    g.position.y = moving ? Math.abs(Math.sin(clock.elapsedTime * 14)) * 0.12 : 0;
    if (ring.current) ring.current.rotation.z = clock.elapsedTime;
  });
  return (
    <group ref={group} position={target} onClick={(e) => (e.stopPropagation(), onSelect())}>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.42, 0.12, 32]} />
        <meshStandardMaterial color="#15191d" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.125, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.36, 0.4, 32]} />
        <meshBasicMaterial color={token.color} toneMapped={false} />
      </mesh>
      {selected && (
        <mesh ref={ring} position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.5, 0.58, 6]} />
          <meshBasicMaterial color={[0.4, 2.4, 2.2]} toneMapped={false} />
        </mesh>
      )}
      <Billboard position={[0, 0.85, 0]} lockX lockZ>
        {token.portrait ? <PortraitCard src={token.portrait} /> : <InitialCard name={token.name} color={token.color} />}
      </Billboard>
    </group>
  );
}

function PortraitCard({ src }: { src: string }) {
  const tex = useTexture(src);
  tex.colorSpace = THREE.SRGBColorSpace;
  return (
    <group>
      <mesh position={[0, 0, -0.01]} castShadow>
        <planeGeometry args={[0.82, 1.06]} />
        <meshStandardMaterial color="#f2b25c" metalness={0.7} roughness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh>
        <planeGeometry args={[0.74, 0.98]} />
        <meshStandardMaterial map={tex} roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function InitialCard({ name, color }: { name: string; color: string }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 192;
    c.height = 256;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#2a2f36");
    grad.addColorStop(1, "#0d1014");
    g.fillStyle = grad;
    g.fillRect(0, 0, 192, 256);
    g.fillStyle = color;
    g.font = "bold 120px Georgia";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(name.slice(0, 1).toUpperCase(), 96, 132);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [name, color]);
  return (
    <group>
      <mesh position={[0, 0, -0.01]} castShadow>
        <planeGeometry args={[0.82, 1.06]} />
        <meshStandardMaterial color="#f2b25c" metalness={0.7} roughness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh>
        <planeGeometry args={[0.74, 0.98]} />
        <meshStandardMaterial map={tex} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
