import Link from "next/link";
import { LogoutButton } from "./logout-button";

const navLinkClass =
  "rounded-md px-2 py-1 text-sm font-medium text-gray-900 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";

/**
 * Encabezado de las páginas con sesión. En pantallas angostas el menú baja a su propia
 * fila y se parte en varias líneas, así nada queda fuera de la pantalla (RNF-12, WCAG 1.4.10).
 */
export function AppHeader() {
  return (
    <header className="border-b border-gray-300 bg-white">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/subscriptions" className="font-bold text-blue-800">
          SubTrack
        </Link>
        <nav
          aria-label="Principal"
          className="order-last flex w-full flex-wrap gap-1 sm:order-none sm:w-auto sm:flex-1 sm:gap-2"
        >
          <Link href="/subscriptions" className={navLinkClass}>
            Mis suscripciones
          </Link>
          <Link href="/categories" className={navLinkClass}>
            Categorías
          </Link>
          <Link href="/billing" className={navLinkClass}>
            Plan
          </Link>
          <Link href="/account" className={navLinkClass}>
            Cuenta
          </Link>
        </nav>
        <LogoutButton />
      </div>
    </header>
  );
}
