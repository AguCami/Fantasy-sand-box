"use client";

/**
 * Almacenamiento local (navegador) mientras no hay backend.
 * Cuando sumemos Supabase, esta es la única pieza a reemplazar.
 */

import { useSyncExternalStore } from "react";
import type { Values } from "@/engine/system";

export interface Character {
  id: string;
  name: string;
  concept: string;
  values: Values;
  /** Valor actual de cada recurso (vida, etc.). */
  current: Record<string, number>;
  conditions: string[];
  /** Id de un retrato de la galería (src/lib/art.ts). */
  portrait?: string;
  createdAt: number;
}

export interface RollLogEntry {
  id: string;
  characterId: string;
  characterName: string;
  label: string;
  notation: string;
  detail: string;
  total: number;
  target?: number;
  success?: boolean;
  degree?: string;
  at: number;
}

export interface Campaign {
  id: string;
  name: string;
  pitch: string;
  systemId: string;
  /** Reglas caseras del DM (texto libre por ahora). */
  houseRules: string;
  characters: Character[];
  log: RollLogEntry[];
  createdAt: number;
}

interface State {
  campaigns: Campaign[];
}

const KEY = "fantasy-sandbox:v1";
const EMPTY: State = { campaigns: [] };
let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = JSON.parse(raw) as State;
  } catch {
    state = EMPTY;
  }
}

function set(next: State) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // almacenamiento lleno o bloqueado: seguimos en memoria
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

function snapshot() {
  load();
  return state;
}

const isClient = () => {
  load();
  return true;
};

export function useStore(): State & { ready: boolean } {
  const s = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  // true solo en el navegador, después de leer el almacenamiento local.
  const ready = useSyncExternalStore(subscribe, isClient, () => false);
  return { ...s, ready };
}

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

function updateCampaign(id: string, fn: (c: Campaign) => Campaign) {
  load();
  set({ campaigns: state.campaigns.map((c) => (c.id === id ? fn(c) : c)) });
}

export const actions = {
  createCampaign(input: Pick<Campaign, "name" | "pitch" | "systemId">): string {
    load();
    const c: Campaign = { ...input, id: uid(), houseRules: "", characters: [], log: [], createdAt: Date.now() };
    set({ campaigns: [c, ...state.campaigns] });
    return c.id;
  },
  deleteCampaign(id: string) {
    load();
    set({ campaigns: state.campaigns.filter((c) => c.id !== id) });
  },
  updateCampaign(id: string, patch: Partial<Pick<Campaign, "name" | "pitch" | "houseRules">>) {
    updateCampaign(id, (c) => ({ ...c, ...patch }));
  },
  addCharacter(campaignId: string, ch: Omit<Character, "id" | "createdAt">): string {
    const id = uid();
    updateCampaign(campaignId, (c) => ({ ...c, characters: [...c.characters, { ...ch, id, createdAt: Date.now() }] }));
    return id;
  },
  updateCharacter(campaignId: string, characterId: string, fn: (ch: Character) => Character) {
    updateCampaign(campaignId, (c) => ({
      ...c,
      characters: c.characters.map((ch) => (ch.id === characterId ? fn(ch) : ch)),
    }));
  },
  deleteCharacter(campaignId: string, characterId: string) {
    updateCampaign(campaignId, (c) => ({ ...c, characters: c.characters.filter((ch) => ch.id !== characterId) }));
  },
  logRoll(campaignId: string, entry: Omit<RollLogEntry, "id" | "at">) {
    updateCampaign(campaignId, (c) => ({
      ...c,
      log: [{ ...entry, id: uid(), at: Date.now() }, ...c.log].slice(0, 100),
    }));
  },
  clearLog(campaignId: string) {
    updateCampaign(campaignId, (c) => ({ ...c, log: [] }));
  },
};
