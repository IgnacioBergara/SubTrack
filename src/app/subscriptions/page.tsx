import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppHeader } from "../_ui/app-header";
import { currentUserId } from "../_ui/current-user";

export const metadata: Metadata = { title: "Mis suscripciones · SubTrack" };

/** RF-07: las suscripciones del usuario. Sin sesión, al login. */
export default async function SubscriptionsPage() {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900">Mis suscripciones</h1>
      </main>
    </>
  );
}
