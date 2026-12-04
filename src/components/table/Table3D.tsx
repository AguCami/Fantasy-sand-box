"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Billboard, OrbitControls, Sparkles, useTexture } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { Suspense, useMemo, useRef } from "react";
import * as THREE from "three";
import { type Dungeon } from "@/engine/dungeon";
import { Board } from "./Board";
import { PaintedMap, type PaintedMapInfo } from "./PaintedMap";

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
  /** Si viene, se usa el mapa pintado en lugar de los bloques. */
  map?: PaintedMapInfo;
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
      camera={{ position: [0, 21, 21], fov: 40 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
    >
      <color attach="background" args={["#070a0d"]} />
      <fog attach="fog" args={["#0b1216", 22, 48]} />
      <hemisphereLight args={["#5f9aa3", "#2a1a20", 1.1]} />
      <directionalLight
        position={[-16, 13, 5]}
        intensity={1.25}
        color="#9cc4d2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-bias={-0.0015}
      />
      <Suspense fallback={null}>
        {props.map ? (
          <PaintedMap map={props.map} dungeon={dungeon} selected={props.selected} onMove={props.onMove} />
        ) : (
          <Board dungeon={dungeon} selected={props.selected} onMove={props.onMove} />
        )}
      </Suspense>
      {props.map ? <CaveLights dungeon={dungeon} /> : <RoomLights dungeon={dungeon} />}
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
        maxDistance={50}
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

/** Luces suaves que respiran sobre las cámaras de la cueva: ámbar y turquesa alternados. */
function CaveLights({ dungeon }: { dungeon: Dungeon }) {
  return (
    <>
      {dungeon.rooms.map((r, i) => {
        const p = toWorld(dungeon, r.x + 1, r.y + 1);
        return <BreathingLight key={i} position={[p.x, 1.6, p.z]} color={i % 2 ? "#3cc8b9" : "#ff9a4a"} phase={i} />;
      })}
    </>
  );
}

function BreathingLight({ position, color, phase }: { position: [number, number, number]; color: string; phase: number }) {
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    if (light.current) light.current.intensity = 7 + Math.sin(clock.elapsedTime * 1.3 + phase) * 1.5;
  });
  return <pointLight ref={light} position={position} color={color} distance={10} decay={1.4} />;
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
      <Billboard position={[0, 1.15, 0]} scale={1.5} lockX lockZ>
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
