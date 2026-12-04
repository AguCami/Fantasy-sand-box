/** Muestra el detalle de una tirada, tachando los dados descartados (~n~). */
export function RollDetail({ text }: { text: string }) {
  return (
    <>
      {text.split(/(~-?\d+~)/).map((part, i) =>
        /^~-?\d+~$/.test(part) ? (
          <s key={i} className="opacity-50" aria-label={`${part.slice(1, -1)} descartado`}>
            {part.slice(1, -1)}
          </s>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}
