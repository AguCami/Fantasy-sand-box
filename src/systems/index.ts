import type { SystemPack } from "@/engine/system";
import { srd5 } from "./srd5";
import { percentil } from "./percentil";

/** Sistemas incluidos. Solo contenido con licencia abierta u original. */
export const SYSTEMS: SystemPack[] = [srd5, percentil];

export function getSystem(id: string): SystemPack | undefined {
  return SYSTEMS.find((s) => s.id === id);
}
