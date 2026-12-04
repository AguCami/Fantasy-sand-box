"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { actions, useStore } from "@/lib/store";
import { SYSTEMS, getSystem } from "@/systems";
import { Backdrop } from "@/components/Backdrop";
import { ART } from "@/lib/art";

export default function Home() {
  const { campaigns, ready } = useStore();
  const router = useRouter();
  const [name, setName] = useState("");
  const [pitch, setPitch] = useState("");
  const [systemId, setSystemId] = useState(SYSTEMS[0].id);

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const id = actions.createCampaign({ name: name.trim(), pitch: pitch.trim(), systemId });
    router.push(`/campana/${id}`);
  };

  return (
    <div className="space-y-14">
      <Backdrop src={ART.home} />
      <section className="rise flex min-h-[52vh] flex-col items-center justify-end pt-10 text-center">
        <p className="font-display text-xs tracking-[0.3em] text-teal uppercase">El sandbox para roleros</p>
        <h1 className="rune-title mx-auto mt-4 max-w-3xl text-4xl leading-tight font-bold sm:text-6xl">
          Vos creás el mundo. Tu mesa lo juega.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-parchment/85">
          Elegí un sistema de reglas, armá tu campaña e invitá a tus jugadores. Fichas, tiradas y estados se adaptan
          solos al sistema.
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <h2 className="font-display text-lg tracking-wide text-gold">Tus campañas</h2>
          {ready && campaigns.length === 0 && (
            <div className="panel p-8 text-center text-mist">
              Todavía no hay campañas. Creá la primera y empezá a construir tu mundo.
            </div>
          )}
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {campaigns.map((c, i) => (
              <li key={c.id} className="rise" style={{ animationDelay: `${i * 50}ms` }}>
                <Link
                  href={`/campana/${c.id}`}
                  className="panel group block h-full p-5 transition-colors hover:border-gold-soft"
                >
                  <p className="text-xs tracking-wider text-ember uppercase">{getSystem(c.systemId)?.name ?? c.systemId}</p>
                  <h3 className="font-display mt-1 text-xl text-parchment group-hover:text-gold">{c.name}</h3>
                  {c.pitch && <p className="mt-2 line-clamp-3 text-mist">{c.pitch}</p>}
                  <p className="mt-4 text-sm text-mist/70">
                    {c.characters.length} {c.characters.length === 1 ? "personaje" : "personajes"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <form onSubmit={create} className="panel h-fit space-y-4 p-6">
          <h2 className="font-display text-lg tracking-wide text-gold">Nueva campaña</h2>
          <label className="block space-y-1">
            <span className="text-sm text-mist">Nombre</span>
            <input
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Las ruinas de Brasaluna"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm text-mist">De qué se trata</span>
            <textarea
              className="field min-h-24"
              value={pitch}
              onChange={(e) => setPitch(e.target.value)}
              placeholder="Una ciudad hundida despierta cada cien años…"
            />
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm text-mist">Sistema de reglas</legend>
            {SYSTEMS.map((s) => (
              <label
                key={s.id}
                className={`block cursor-pointer rounded-xl border p-3 transition-colors ${
                  systemId === s.id ? "border-gold-soft bg-gold/5" : "border-edge hover:border-edge/100"
                }`}
              >
                <input
                  type="radio"
                  name="system"
                  className="sr-only"
                  checked={systemId === s.id}
                  onChange={() => setSystemId(s.id)}
                />
                <span className="font-display text-sm text-parchment">{s.name}</span>
                <span className="mt-1 block text-sm text-mist">{s.description}</span>
              </label>
            ))}
          </fieldset>
          <button className="btn w-full" type="submit">
            Crear campaña
          </button>
        </form>
      </section>
    </div>
  );
}
