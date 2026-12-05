import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPlan, listCategories, listSubscriptions } from "@/infrastructure/container";
import { AppHeader } from "../../../_ui/app-header";
import { currentUserId } from "../../../_ui/current-user";
import { SubscriptionForm } from "../../subscription-form";

export const metadata: Metadata = { title: "Editar suscripción · SubTrack" };

interface PageProps {
  params: Promise<{ id: string }>;
}

/** RF-08: edición de una suscripción propia. Una ajena o inexistente es un 404 (RNF-05). */
export default async function EditSubscriptionPage({ params }: PageProps) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  // Se busca entre las del usuario: una ajena nunca aparece, igual que en la API.
  const { id } = await params;
  const [listed, { plan }, categories] = await Promise.all([
    listSubscriptions({ userId }),
    getPlan({ userId }),
    listCategories({ userId }),
  ]);
  const subscription = listed.ok ? listed.subscriptions.find((found) => found.id === id) : null;
  if (!subscription) notFound();

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
        <div>
          <Link
            href="/subscriptions"
            className="text-sm font-semibold text-blue-800 underline underline-offset-2"
          >
            Volver a mis suscripciones
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">Editar {subscription.name}</h1>
        </div>
        {/* RF-12: asignar una categoría es de Pro. */}
        <SubscriptionForm
          subscription={subscription}
          categories={plan === "pro" ? categories : []}
        />
      </main>
    </>
  );
}
