"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { actions, useStore } from "@/lib/store";
import { getSystem } from "@/systems";
import { computeResourceMax, defaultValues } from "@/engine/system";
import { RollLog } from "@/components/RollLog";
import { Backdrop } from "@/components/Backdrop";
import { ART, portraitSrc } from "@/lib/art";

export default function CampaignPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { campaigns, ready } = useStore();
  const campaign = campaigns.find((c) => c.id === id);
  const [name, setName] = useState("");
  const [concept, setConcept] = useState("");

  if (!ready) return null;
  if (!campaign) {
    return (
      <div className="panel mt-10 p-8 text-center">
        <p className="text-mist">No encontramos esta campaña.</p>
        <Link href="/" className="btn mt-4">
          Volver
        </Link>
      </div>
    );
  }
  const system = getSystem(campaign.systemId);

  const addCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!system || !name.trim()) return;
    const values = defaultValues(system);
    const current = computeResourceMax(system, values);
    const pid = actions.addCharacter(campaign.id, {
      name: name.trim(),
      concept: concept.trim(),
      values,
      current,
      conditions: [],
    });
    setName("");
    setConcept("");
    router.push(`/campana/${campaign.id}/personaje/${pid}`);
  };

  const remove = () => {
    if (confirm(`¿Borrar la campaña "${campaign.name}"? No se puede deshacer.`)) {
      actions.deleteCampaign(campaign.id);
      router.push("/");
    }
  };

  return (
    <div className="space-y-8 pt-6">
      <Backdrop src={ART.campaign} />
      <header className="rise flex min-h-[34vh] flex-col justify-end">
        <p className="text-xs tracking-wider text-ember uppercase">{system?.name ?? "Sistema desconocido"}</p>
        <h1 className="rune-title mt-2 text-4xl font-bold sm:text-5xl">{campaign.name}</h1>
        {campaign.pitch && <p className="mt-3 max-w-2xl text-lg text-mist">{campaign.pitch}</p>}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="panel p-6">
            <h2 className="font-display text-lg tracking-wide text-gold">La compañía</h2>
            {campaign.characters.length === 0 ? (
              <p className="mt-3 text-mist">Nadie se unió todavía. Creá el primer personaje.</p>
            ) : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {campaign.characters.map((ch) => (
                  <li key={ch.id}>
                    <Link
                      href={`/campana/${campaign.id}/personaje/${ch.id}`}
                      className="group flex items-center gap-4 rounded-xl border border-edge bg-black/20 p-4 transition-colors hover:border-gold-soft"
                    >
                      {portraitSrc(ch.portrait) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={portraitSrc(ch.portrait)}
                          alt=""
                          className="portrait-frame size-16 shrink-0 object-cover object-top"
                        />
                      ) : (
                        <span className="portrait-frame font-display flex size-16 shrink-0 items-center justify-center text-xl text-gold">
                          {ch.name.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="font-display block truncate text-parchment group-hover:text-gold">
                          {ch.name}
                        </span>
                        {ch.concept && <span className="block truncate text-sm text-mist">{ch.concept}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={addCharacter} className="mt-6 grid gap-3 border-t border-edge pt-5 sm:grid-cols-[1fr_1fr_auto]">
              <input
                className="field"
                placeholder="Nombre del personaje"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <input
                className="field"
                placeholder="Concepto (ej: paladina caída)"
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
              />
              <button className="btn" type="submit" disabled={!system}>
                Crear personaje
              </button>
            </form>
          </section>

          <section className="panel p-6">
            <h2 className="font-display text-lg tracking-wide text-gold">Reglas caseras del DM</h2>
            <p className="mt-1 text-sm text-mist">
              Lo que escribas acá tiene prioridad sobre el manual. Más adelante el asistente de reglas lo va a usar.
            </p>
            <textarea
              className="field mt-4 min-h-32"
              defaultValue={campaign.houseRules}
              onBlur={(e) => actions.updateCampaign(campaign.id, { houseRules: e.target.value })}
              placeholder="Ej: las pociones se toman como acción adicional. Los críticos maximizan un dado."
            />
          </section>

          <button onClick={remove} className="text-sm text-mist/70 hover:text-blood">
            Borrar campaña
          </button>
        </div>

        <RollLog log={campaign.log} onClear={() => actions.clearLog(campaign.id)} />
      </div>
    </div>
  );
}
