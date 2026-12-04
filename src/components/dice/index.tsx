"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import type { RollResult } from "@/engine/dice";
import { diceFromResult } from "./polyhedra";
import type { DiceThrow } from "./DiceTray";

/** Capa de dados 3D, cargada solo en el navegador. */
export const DiceTray = dynamic(() => import("./DiceTray"), { ssr: false });

/** Estado de la última tirada para lanzar los dados 3D. */
export function useDiceThrow() {
  const [current, setCurrent] = useState<DiceThrow | null>(null);
  const toss = useCallback((result: RollResult) => {
    setCurrent((prev) => ({ id: (prev?.id ?? 0) + 1, dice: diceFromResult(result) }));
  }, []);
  return { current, toss };
}
