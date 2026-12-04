import type { DerivedField, InputField, RollDef, RollVariant, SystemPack } from "@/engine/system";

/**
 * Paquete basado en el System Reference Document 5.2 (SRD 5.2),
 * publicado por Wizards of the Coast bajo licencia CC BY 4.0.
 * Solo usa contenido del SRD; los textos están resumidos y traducidos.
 */

const ABILITIES = [
  { id: "fue", label: "Fuerza", abbr: "FUE" },
  { id: "des", label: "Destreza", abbr: "DES" },
  { id: "con", label: "Constitución", abbr: "CON" },
  { id: "int", label: "Inteligencia", abbr: "INT" },
  { id: "sab", label: "Sabiduría", abbr: "SAB" },
  { id: "car", label: "Carisma", abbr: "CAR" },
] as const;

type AbilityId = (typeof ABILITIES)[number]["id"];

const SKILLS: { id: string; label: string; ability: AbilityId }[] = [
  { id: "acrobacias", label: "Acrobacias", ability: "des" },
  { id: "animales", label: "Trato con animales", ability: "sab" },
  { id: "arcanos", label: "Arcanos", ability: "int" },
  { id: "atletismo", label: "Atletismo", ability: "fue" },
  { id: "engano", label: "Engaño", ability: "car" },
  { id: "historia", label: "Historia", ability: "int" },
  { id: "interpretacion", label: "Interpretación", ability: "car" },
  { id: "intimidacion", label: "Intimidación", ability: "car" },
  { id: "investigacion", label: "Investigación", ability: "int" },
  { id: "juego_manos", label: "Juego de manos", ability: "des" },
  { id: "medicina", label: "Medicina", ability: "sab" },
  { id: "naturaleza", label: "Naturaleza", ability: "int" },
  { id: "percepcion", label: "Percepción", ability: "sab" },
  { id: "perspicacia", label: "Perspicacia", ability: "sab" },
  { id: "persuasion", label: "Persuasión", ability: "car" },
  { id: "religion", label: "Religión", ability: "int" },
  { id: "sigilo", label: "Sigilo", ability: "des" },
  { id: "supervivencia", label: "Supervivencia", ability: "sab" },
];

const D20: RollVariant[] = [
  { id: "ventaja", label: "Ventaja", dice: "2d20kh1" },
  { id: "desventaja", label: "Desventaja", dice: "2d20kl1" },
];

const abbr = (id: AbilityId) => ABILITIES.find((a) => a.id === id)!.abbr;

const inputs: InputField[] = [
  { id: "nivel", label: "Nivel", kind: "number", default: 1, min: 1, max: 20, group: "basico" },
  ...ABILITIES.map<InputField>((a) => ({
    id: a.id,
    label: a.label,
    abbr: a.abbr,
    kind: "number",
    default: 10,
    min: 1,
    max: 30,
    group: "caracteristicas",
    showDerived: `mod_${a.id}`,
  })),
  { id: "ca", label: "Clase de armadura", abbr: "CA", kind: "number", default: 10, min: 0, max: 40, group: "basico" },
  { id: "velocidad", label: "Velocidad (pies)", kind: "number", default: 30, min: 0, max: 200, group: "basico" },
  { id: "pv_max", label: "Puntos de vida máximos", kind: "number", default: 10, min: 1, max: 999, group: "basico" },
  ...ABILITIES.map<InputField>((a) => ({
    id: `comp_salv_${a.id}`,
    label: `Competente en salvación de ${a.label}`,
    kind: "toggle",
    default: 0,
    group: "salvaciones",
  })),
  ...SKILLS.map<InputField>((s) => ({
    id: `comp_${s.id}`,
    label: `Competente en ${s.label}`,
    kind: "toggle",
    default: 0,
    group: "habilidades",
  })),
];

const derived: DerivedField[] = [
  { id: "competencia", label: "Bonificador de competencia", formula: "2 + floor((nivel - 1) / 4)", format: "signed", group: "basico" },
  ...ABILITIES.map<DerivedField>((a) => ({
    id: `mod_${a.id}`,
    label: `Modificador de ${a.label}`,
    formula: `floor((${a.id} - 10) / 2)`,
    format: "signed",
    group: "caracteristicas",
  })),
  ...ABILITIES.map<DerivedField>((a) => ({
    id: `salv_${a.id}`,
    label: `Salvación de ${a.label}`,
    formula: `mod_${a.id} + comp_salv_${a.id} * competencia`,
    format: "signed",
    group: "salvaciones",
  })),
  ...SKILLS.map<DerivedField>((s) => ({
    id: `hab_${s.id}`,
    label: `${s.label} (${abbr(s.ability)})`,
    formula: `mod_${s.ability} + comp_${s.id} * competencia`,
    format: "signed",
    group: "habilidades",
  })),
  { id: "iniciativa", label: "Iniciativa", formula: "mod_des", format: "signed", group: "basico" },
  { id: "percepcion_pasiva", label: "Percepción pasiva", formula: "10 + hab_percepcion", group: "basico" },
];

const rolls: RollDef[] = [
  { id: "iniciativa", label: "Iniciativa", group: "basico", dice: "1d20", modifier: "iniciativa", variants: D20 },
  {
    id: "muerte",
    label: "Salvación contra muerte",
    group: "basico",
    dice: "1d20",
    target: "10",
    success: "over",
    degrees: [
      { label: "¡20 natural! Recuperás 1 PV", when: "total == 20" },
      { label: "1 natural: cuenta como dos fallos", when: "total == 1" },
    ],
  },
  ...ABILITIES.map<RollDef>((a) => ({
    id: `prueba_${a.id}`,
    label: `Prueba de ${a.label}`,
    group: "caracteristicas",
    dice: "1d20",
    modifier: `mod_${a.id}`,
    variants: D20,
  })),
  ...ABILITIES.map<RollDef>((a) => ({
    id: `tirada_salv_${a.id}`,
    label: `Salvación de ${a.label}`,
    group: "salvaciones",
    dice: "1d20",
    modifier: `salv_${a.id}`,
    toggle: `comp_salv_${a.id}`,
    variants: D20,
  })),
  ...SKILLS.map<RollDef>((s) => ({
    id: `tirada_${s.id}`,
    label: s.label,
    group: "habilidades",
    dice: "1d20",
    modifier: `hab_${s.id}`,
    toggle: `comp_${s.id}`,
    variants: D20,
  })),
];

export const srd5: SystemPack = {
  id: "srd-5.2",
  name: "SRD 5.2 (compatible con 5e)",
  version: "0.1.0",
  description:
    "Fantasía heroica con d20: seis características, competencias, ventaja y desventaja. Basado en el SRD 5.2 de libre uso.",
  license: {
    name: "CC BY 4.0",
    url: "https://creativecommons.org/licenses/by/4.0/legalcode",
    attribution:
      "This work includes material from the System Reference Document 5.2 (“SRD 5.2”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.",
  },
  groups: [
    { id: "basico", label: "Combate y básicos" },
    { id: "caracteristicas", label: "Características" },
    { id: "salvaciones", label: "Tiradas de salvación" },
    { id: "habilidades", label: "Habilidades" },
  ],
  inputs,
  derived,
  resources: [{ id: "pv", label: "Puntos de vida", max: "pv_max", color: "#b4383a" }],
  rolls,
  conditions: [
    { id: "agarrado", label: "Agarrado", description: "Tu velocidad es 0 y tenés desventaja al atacar a cualquiera que no sea quien te agarra." },
    { id: "apresado", label: "Apresado", description: "Velocidad 0. Tus ataques y salvaciones de Destreza tienen desventaja; los ataques contra vos, ventaja." },
    { id: "asustado", label: "Asustado", description: "Desventaja en pruebas y ataques mientras veas la fuente del miedo; no podés acercarte a ella." },
    { id: "aturdido", label: "Aturdido", description: "Incapacitado. Fallás las salvaciones de Fuerza y Destreza; los ataques contra vos tienen ventaja." },
    { id: "cegado", label: "Cegado", description: "No ves. Tus ataques tienen desventaja y los ataques contra vos, ventaja." },
    { id: "derribado", label: "Derribado", description: "Solo podés arrastrarte o gastar movimiento para pararte. Desventaja al atacar; los ataques cuerpo a cuerpo cercanos contra vos tienen ventaja." },
    { id: "ensordecido", label: "Ensordecido", description: "No oís y fallás cualquier prueba que dependa del oído." },
    { id: "envenenado", label: "Envenenado", description: "Desventaja en tiradas de ataque y pruebas de característica." },
    { id: "hechizado", label: "Hechizado", description: "No podés atacar a quien te hechizó y esa criatura tiene ventaja en sus interacciones sociales con vos." },
    { id: "incapacitado", label: "Incapacitado", description: "No podés realizar acciones, acciones adicionales ni reacciones, y no podés concentrarte." },
    { id: "inconsciente", label: "Inconsciente", description: "Incapacitado y derribado; soltás lo que tenés en las manos. Fallás salvaciones de Fuerza y Destreza; los ataques cercanos contra vos son críticos." },
    { id: "invisible", label: "Invisible", description: "No te pueden ver sin ayuda mágica. Tus ataques tienen ventaja y los ataques contra vos, desventaja." },
    { id: "paralizado", label: "Paralizado", description: "Incapacitado, velocidad 0. Fallás salvaciones de Fuerza y Destreza; los ataques cercanos contra vos son críticos." },
    { id: "petrificado", label: "Petrificado", description: "Convertido en sustancia inanimada. Incapacitado, resistencia a todo el daño y sin envejecer." },
    { id: "agotamiento", label: "Agotamiento", description: "Acumulativo. Cada nivel resta 2 a las pruebas d20 y 5 pies de velocidad. Al nivel 6, morís." },
  ],
};
