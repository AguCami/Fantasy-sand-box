import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Cinzel, EB_Garamond } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({ variable: "--font-cinzel", subsets: ["latin"], weight: ["500", "700"] });
const garamond = EB_Garamond({ variable: "--font-garamond", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Fantasy Sandbox",
  description: "El sandbox para roleros: el DM crea el mundo, la mesa lo juega.",
};

export const viewport: Viewport = {
  themeColor: "#0c0a0f",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${cinzel.variable} ${garamond.variable}`}>
      <body className="antialiased">
        <div className="sky" aria-hidden />
        <header className="mx-auto flex max-w-[1480px] items-center justify-between px-5 py-5">
          <Link href="/" className="rune-title text-xl font-bold">
            Fantasy Sandbox
          </Link>
          <nav className="flex gap-5 text-sm text-mist">
            <Link href="/" className="hover:text-parchment">
              Campañas
            </Link>
            <Link href="/mesa" className="hover:text-parchment">
              Mesa
            </Link>
            <Link href="/sistemas" className="hover:text-parchment">
              Sistemas
            </Link>
          </nav>
        </header>
        <main className="mx-auto max-w-[1480px] px-5 pb-20">{children}</main>
        <footer className="mx-auto max-w-[1480px] px-5 pb-10 text-xs text-mist/70">
          Sistemas incluidos con licencia abierta. <Link href="/sistemas" className="underline">Ver licencias y atribuciones</Link>.
        </footer>
      </body>
    </html>
  );
}
