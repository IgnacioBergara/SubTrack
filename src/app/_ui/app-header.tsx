import Link from "next/link";
import { LogoutButton } from "./logout-button";

/** Encabezado de las páginas con sesión. */
export function AppHeader() {
  return (
    <header className="border-b border-gray-300 bg-white">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-3">
        <Link href="/subscriptions" className="font-bold text-blue-800">
          SubTrack
        </Link>
        <LogoutButton />
      </div>
    </header>
  );
}
