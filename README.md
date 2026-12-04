# Fantasy Sandbox

Plataforma para roleros, pensada para usar en PC: **el DM crea el mundo y la campaña, la mesa la juega**.
No trae historias armadas: da las herramientas (sistemas de reglas, fichas, tiradas, estados, reglas caseras) y cada mesa crea la suya.

## Estado actual (base)

- **Motor de reglas genérico** (`src/engine/`)
  - `dice.ts`: notación de dados (`2d6+3`, `4d6kh3`, `2d20kl1`, `d100`, `4dF`).
  - `formula.ts`: fórmulas seguras sin `eval` (`floor((fue - 10) / 2)`, `if()`, `min`, `max`…).
  - `system.ts`: formato de **paquetes de sistema**, con cálculos, tiradas, grados de éxito y validación.
- **Sistemas incluidos** (`src/systems/`), todos legales:
  - **SRD 5.2** (compatible con 5e), con licencia CC BY 4.0 y atribución incluida.
  - **Percentil**, un sistema d100 original del proyecto, para comprobar que el motor no depende del d20.
- **App web** (Next.js 15, React 19, Tailwind 4)
  - Crear campañas eligiendo el sistema de reglas.
  - Personajes con ficha generada automáticamente según el sistema.
  - Tiradas con ventaja y desventaja, registro de tiradas, vida y recursos, estados.
  - Reglas caseras del DM.
  - Página de sistemas y licencias.
- Por ahora los datos se guardan en el navegador (`src/lib/store.ts`). Es la pieza que se reemplaza por un backend.

## Política de contenido

Solo se incluyen reglas con licencia abierta (SRD 5.2 CC BY 4.0, ORC, etc.) o contenido original.
Los manuales comerciales **no** se distribuyen.

## Desarrollo

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # tests del motor
npm run build
```

## Próximos pasos

1. Backend (Supabase): cuentas, campañas compartidas e invitaciones por link.
2. Mesa en tiempo real: escenas, mapas, tokens, niebla de guerra y dados compartidos.
3. Wiki del mundo (lugares, NPCs, facciones) y diario de sesión.
4. Más sistemas con licencia abierta (Pathfinder 2e ORC, Fate SRD…) y editor de paquetes.
5. Asistente de reglas con IA que respete las reglas caseras del DM.
6. Dirección de arte final: fondos, retratos y ambiente sonoro.
