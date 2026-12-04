import type { InputField, RollDef, SystemPack } from "@/engine/system";

/**
 * "Percentil": sistema genérico original de este proyecto, para comprobar
 * que el motor no depende del d20. Se tira 1d100 y hay que sacar igual o
 * menos que el valor de la habilidad.
 */

const ATTRS = [
  { id: "fisico", label: "Físico" },
  { id: "agilidad", label: "Agilidad" },
  { id: "mente", label: "Mente" },
  { id: "presencia", label: "Presencia" },
];

const SKILLS = [
  { id: "pelea", label: "Pelea", base: 25 },
  { id: "disparo", label: "Disparo", base: 20 },
  { id: "sigilo", label: "Sigilo", base: 20 },
  { id: "percibir", label: "Percibir", base: 25 },
  { id: "saber", label: "Saber", base: 10 },
  { id: "convencer", label: "Convencer", base: 15 },
  { id: "sobrevivir", label: "Sobrevivir", base: 15 },
  { id: "ocultismo", label: "Ocultismo", base: 5 },
];

const degrees = [
  { label: "¡Pifia!", when: "total >= 96" },
  { label: "Crítico", when: "total <= max(1, floor(target / 10))" },
  { label: "Éxito extremo", when: "total <= floor(target / 5)" },
  { label: "Éxito difícil", when: "total <= floor(target / 2)" },
];

const inputs: InputField[] = [
  ...ATTRS.map<InputField>((a) => ({
    id: a.id,
    label: a.label,
    kind: "number",
    default: 50,
    min: 1,
    max: 100,
    group: "atributos",
  })),
  ...SKILLS.map<InputField>((s) => ({
    id: s.id,
    label: s.label,
    kind: "number",
    default: s.base,
    min: 0,
    max: 100,
    group: "habilidades",
  })),
];

const rolls: RollDef[] = [
  ...ATTRS.map<RollDef>((a) => ({
    id: `tirada_${a.id}`,
    label: a.label,
    group: "atributos",
    dice: "1d100",
    target: a.id,
    success: "under",
    degrees,
  })),
  { id: "tirada_esquivar", label: "Esquivar", group: "derivados", dice: "1d100", target: "esquivar", success: "under", degrees },
  ...SKILLS.map<RollDef>((s) => ({
    id: `tirada_${s.id}`,
    label: s.label,
    group: "habilidades",
    dice: "1d100",
    target: s.id,
    success: "under",
    degrees,
  })),
];

export const percentil: SystemPack = {
  id: "percentil",
  name: "Percentil (genérico)",
  version: "0.1.0",
  description:
    "Sistema d100 de tirar por debajo: sirve para horror, misterio o fantasía oscura. Grados de éxito y pifias.",
  license: {
    name: "CC BY 4.0",
    url: "https://creativecommons.org/licenses/by/4.0/legalcode",
    attribution: "Percentil es un sistema original del proyecto Fantasy Sandbox.",
  },
  groups: [
    { id: "atributos", label: "Atributos" },
    { id: "derivados", label: "Derivados" },
    { id: "habilidades", label: "Habilidades" },
  ],
  inputs,
  derived: [
    { id: "esquivar", label: "Esquivar", formula: "floor(agilidad / 2)", format: "percent", group: "derivados" },
    { id: "vida_max", label: "Vida máxima", formula: "5 + floor(fisico / 10)", group: "derivados" },
    { id: "voluntad_max", label: "Voluntad máxima", formula: "5 + floor(mente / 10)", group: "derivados" },
  ],
  resources: [
    { id: "vida", label: "Vida", max: "vida_max", color: "#b4383a" },
    { id: "voluntad", label: "Voluntad", max: "voluntad_max", color: "#5a6fd1" },
  ],
  rolls,
  conditions: [
    { id: "herido", label: "Herido", description: "-20 a todas las tiradas físicas hasta recibir atención." },
    { id: "conmocionado", label: "Conmocionado", description: "-20 a todas las tiradas mentales durante la escena." },
    { id: "aterrado", label: "Aterrado", description: "Solo podés huir o esconderte hasta superar una tirada de Mente." },
    { id: "inconsciente", label: "Inconsciente", description: "No podés actuar. Despertás con 1 de Vida tras un rato o con ayuda." },
  ],
};
