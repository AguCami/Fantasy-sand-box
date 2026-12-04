/** Arte incluido en la app (generado para el proyecto). */
export const ART = {
  home: "/art/ciudad.webp",
  campaign: "/art/taberna.webp",
};

export const PORTRAITS = [
  { id: "paladina", label: "Paladina", src: "/art/paladina.webp" },
  { id: "bruja", label: "Bruja", src: "/art/bruja.webp" },
];

export const portraitSrc = (id?: string) => PORTRAITS.find((p) => p.id === id)?.src;
