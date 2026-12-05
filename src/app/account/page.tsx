import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccount } from "@/infrastructure/container";
import { AppHeader } from "../_ui/app-header";
import { currentUserId } from "../_ui/current-user";
import { secondaryButtonClass } from "../_ui/styles";
import { AlertSettingsForm } from "./alert-settings-form";
import { DeleteAccountForm } from "./delete-account-form";

export const metadata: Metadata = { title: "Cuenta · SubTrack" };

const sectionClass = "flex flex-col gap-3 rounded-md border border-gray-300 bg-white p-4";

/** RF-14 / RF-15 / RF-16: avisos, exportación y borrado de la cuenta. Sin sesión, al login. */
export default async function AccountPage() {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const account = await getAccount({ userId });
  if (!account) redirect("/login");

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Cuenta</h1>
          {/* Un email largo no tiene dónde cortarse: se parte donde haga falta. */}
          <p className="break-all text-gray-700">{account.email}</p>
        </div>

        <section aria-labelledby="alerts" className={sectionClass}>
          <h2 id="alerts" className="text-lg font-semibold">
            Avisos de renovación
          </h2>
          {account.alertsEnabled ? (
            <p className="text-gray-700">Los avisos por email están activos.</p>
          ) : (
            <p className="text-gray-700">
              Los avisos por email llegan solo con el plan Pro.{" "}
              <Link
                href="/billing"
                className="font-semibold text-blue-800 underline underline-offset-2"
              >
                Ver el plan Pro
              </Link>
            </p>
          )}
          <AlertSettingsForm alertDaysBefore={account.alertDaysBefore} />
        </section>

        <section aria-labelledby="export" className={sectionClass}>
          <h2 id="export" className="text-lg font-semibold">
            Exportar
          </h2>
          <p className="text-gray-700">Todas tus suscripciones en un archivo CSV.</p>
          <div>
            {/* Un <a> común y no Link: es un archivo, no una página de la app. */}
            <a href="/api/subscriptions/export" download className={secondaryButtonClass}>
              Descargar CSV
            </a>
          </div>
        </section>

        <section aria-labelledby="delete" className={sectionClass}>
          <h2 id="delete" className="text-lg font-semibold">
            Borrar la cuenta
          </h2>
          <p className="text-gray-700">
            Se borran tu cuenta y todas tus suscripciones. Si tenés Pro, también se cancela el
            cobro. No se puede deshacer.
          </p>
          <DeleteAccountForm />
        </section>
      </main>
    </>
  );
}
