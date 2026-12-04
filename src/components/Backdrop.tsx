/** Ilustración de fondo de una pantalla. */
export function Backdrop({ src }: { src: string }) {
  return <div className="backdrop" aria-hidden style={{ backgroundImage: `url(${src})` }} />;
}
