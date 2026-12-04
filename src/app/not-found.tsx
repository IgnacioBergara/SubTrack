import Link from "next/link";

/** 404 de toda la app, también para recursos ajenos: no revela si existen (RNF-05). */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-4 px-4">
      <h1 className="text-2xl font-bold text-gray-900">No encontramos esa página</h1>
      <p className="text-gray-700">Puede que se haya borrado o que el link esté mal.</p>
      <Link
        href="/subscriptions"
        className="font-semibold text-blue-800 underline underline-offset-2"
      >
        Ir a mis suscripciones
      </Link>
    </main>
  );
}
