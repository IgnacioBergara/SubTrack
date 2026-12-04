import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPlan } from "@/infrastructure/container";
import { AppHeader } from "../_ui/app-header";
import { currentUserId } from "../_ui/current-user";
import { UpgradeButton } from "./upgrade-button";

export const metadata: Metadata = { title: "Plan · SubTrack" };

interface PageProps {
  searchParams: Promise<{ checkout?: string | string[] }>;
}

/** Lo que suma Pro sobre Free (RN-07, RF-10, RF-14). */
const PRO_BENEFITS = [
  "Suscripciones activas sin límite.",
  "Categorías propias para agrupar el gasto.",
  "Avisos por email antes de cada renovación.",
];

/** RF-12 / RF-13: el plan del usuario y el pase a Pro. Sin sesión, al login. */
export default async function BillingPage({ searchParams }: PageProps) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const { plan, activeSubscriptionLimit } = await getPlan({ userId });
  const checkout = (await searchParams).checkout;
  const notice = checkoutNotice(checkout, plan === "pro");

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900">Plan</h1>

        {notice && (
          <p
            role="status"
            className="rounded-md border border-blue-300 bg-blue-50 p-3 text-sm text-blue-900"
          >
            {notice}
          </p>
        )}

        <section className="rounded-md border border-gray-300 bg-white p-4">
          <p className="text-lg">
            Tu plan: <strong>{plan === "pro" ? "Pro" : "Free"}</strong>
          </p>
          <p className="text-gray-700">
            {activeSubscriptionLimit === null
              ? "Sin límite de suscripciones."
              : `Hasta ${activeSubscriptionLimit} suscripciones activas.`}
          </p>
        </section>

        {plan === "free" && (
          <section
            aria-labelledby="pro"
            className="flex flex-col gap-3 rounded-md border border-gray-300 bg-white p-4"
          >
            <h2 id="pro" className="text-lg font-semibold">
              SubTrack Pro
            </h2>
            <ul className="list-inside list-disc text-gray-900">
              {PRO_BENEFITS.map((benefit) => (
                <li key={benefit}>{benefit}</li>
              ))}
            </ul>
            <p className="text-sm text-gray-700">
              El pago se hace en el checkout de Stripe, en modo test: no se cobra nada real.
            </p>
            <UpgradeButton />
          </section>
        )}
      </main>
    </>
  );
}

/**
 * Stripe vuelve con ?checkout=success o ?checkout=cancelled. El plan lo cambia el webhook,
 * que puede llegar un instante después que el usuario: mientras tanto, se lo dice.
 */
function checkoutNotice(checkout: unknown, isPro: boolean): string | null {
  if (checkout === "success") {
    return isPro
      ? "¡Listo! Ya tenés Pro."
      : "Estamos confirmando tu pago. Recargá en unos segundos.";
  }
  if (checkout === "cancelled") return "No se hizo ningún cobro.";
  return null;
}
