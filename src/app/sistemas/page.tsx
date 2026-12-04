import { SYSTEMS } from "@/systems";

export const metadata = { title: "Sistemas y licencias · Fantasy Sandbox" };

export default function SystemsPage() {
  return (
    <div className="space-y-8 pt-6">
      <header>
        <h1 className="rune-title text-4xl font-bold">Sistemas de reglas</h1>
        <p className="mt-3 max-w-2xl text-mist">
          Fantasy Sandbox solo incluye reglas con licencia abierta o creadas por el proyecto. Cada sistema muestra su
          licencia y atribución.
        </p>
      </header>
      <ul className="grid gap-5 md:grid-cols-2">
        {SYSTEMS.map((s) => (
          <li key={s.id} className="panel p-6">
            <h2 className="font-display text-xl text-gold">{s.name}</h2>
            <p className="mt-2 text-mist">{s.description}</p>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-mist">Versión</dt>
              <dd>{s.version}</dd>
              <dt className="text-mist">Tiradas</dt>
              <dd>{s.rolls.length}</dd>
              <dt className="text-mist">Estados</dt>
              <dd>{s.conditions.length}</dd>
              <dt className="text-mist">Licencia</dt>
              <dd>
                <a href={s.license.url} className="underline hover:text-gold" target="_blank" rel="noreferrer">
                  {s.license.name}
                </a>
              </dd>
            </dl>
            <p className="mt-4 rounded-lg border border-edge bg-black/25 p-3 text-xs text-mist">{s.license.attribution}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
