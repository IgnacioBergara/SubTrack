import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CategoryView } from "@/application/category-view";
import type { DashboardCurrency } from "@/application/get-expense-dashboard";
import type { SubscriptionView } from "@/application/subscription-view";
import { isSubscriptionStatus, type SubscriptionStatus } from "@/domain/subscription";
import {
  getExpenseDashboard,
  getPlan,
  listCategories,
  listSubscriptions,
} from "@/infrastructure/container";
import { AppHeader } from "../_ui/app-header";
import { currentUserId } from "../_ui/current-user";
import { cycleLabel, formatDate, formatMoney, statusLabel } from "../_ui/format";
import { type SubscriptionFilters, subscriptionsHref } from "../_ui/subscriptions-href";
import { ActionErrorsProvider, SubscriptionActions } from "./subscription-actions";
import { SubscriptionForm } from "./subscription-form";

export const metadata: Metadata = { title: "Mis suscripciones · SubTrack" };

interface PageProps {
  searchParams: Promise<{ status?: string | string[]; categoryId?: string | string[] }>;
}

/** Filtros del listado (RF-07): sin estado muestra todas. */
const STATUS_FILTERS: { label: string; status: SubscriptionStatus | null }[] = [
  { label: "Todas", status: null },
  { label: "Activas", status: "active" },
  { label: "Pausadas", status: "paused" },
  { label: "Canceladas", status: "cancelled" },
];

/** RF-07 / RF-11: las suscripciones del usuario y su panel de gastos. Sin sesión, al login. */
export default async function SubscriptionsPage({ searchParams }: PageProps) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const [{ plan }, categories, dashboard] = await Promise.all([
    getPlan({ userId }),
    listCategories({ userId }),
    getExpenseDashboard({ userId }),
  ]);

  // Un estado o una categoría desconocidos en la URL se ignoran: se muestran todas.
  const query = await searchParams;
  const status =
    typeof query.status === "string" && isSubscriptionStatus(query.status) ? query.status : null;
  const categoryId = categories.some(({ id }) => id === query.categoryId)
    ? (query.categoryId as string)
    : null;
  const filters: SubscriptionFilters = { status, categoryId };

  const listed = await listSubscriptions({
    userId,
    status: status ?? undefined,
    categoryId: categoryId ?? undefined,
  });
  const subscriptions = listed.ok ? listed.subscriptions : [];
  // RF-12: asignar y filtrar por categoría es de Pro.
  const pickable = plan === "pro" ? categories : [];

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900">Mis suscripciones</h1>

        <Spending currencies={dashboard.currencies} />

        <section aria-labelledby="new-subscription" className="flex flex-col gap-4">
          <h2 id="new-subscription" className="text-lg font-semibold">
            Nueva suscripción
          </h2>
          <SubscriptionForm categories={pickable} />
        </section>

        <section aria-labelledby="list" className="flex flex-col gap-4">
          <h2 id="list" className="text-lg font-semibold">
            Listado
          </h2>
          <StatusFilter filters={filters} />
          {pickable.length > 0 && <CategoryFilter filters={filters} categories={pickable} />}
          <ActionErrorsProvider>
            <SubscriptionsTable
              subscriptions={subscriptions}
              categories={categories}
              filters={filters}
            />
          </ActionErrorsProvider>
        </section>
      </main>
    </>
  );
}

/** RF-11: total mensual, total anual y desglose por categoría, un bloque por moneda. */
function Spending({ currencies }: { currencies: DashboardCurrency[] }) {
  return (
    <section aria-labelledby="spending" className="flex flex-col gap-4">
      <h2 id="spending" className="text-lg font-semibold">
        Gastos
      </h2>
      {currencies.length === 0 ? (
        <p className="text-gray-700">Todavía no tenés suscripciones activas.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {currencies.map(({ currency, monthlyCents, yearlyCents, categories }) => (
            <article key={currency} className="rounded-md border border-gray-300 bg-white p-4">
              <h3 className="font-semibold">{currency}</h3>
              <dl className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <dt className="text-sm text-gray-700">Total mensual</dt>
                  <dd className="text-xl font-bold">{formatMoney(monthlyCents, currency)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-700">Total anual</dt>
                  <dd className="text-xl font-bold">{formatMoney(yearlyCents, currency)}</dd>
                </div>
              </dl>
              <h4 className="mt-4 text-sm font-semibold">Por categoría, por mes</h4>
              <ul className="mt-1 text-sm">
                {categories.map((category) => (
                  <li key={category.categoryId ?? "none"} className="flex justify-between">
                    <span>{category.name ?? "Sin categoría"}</span>
                    <span>{formatMoney(category.monthlyCents, currency)}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/** Un filtro del listado: cada link cambia un filtro y conserva el otro (RF-07). */
function FilterNav({
  label,
  options,
}: {
  label: string;
  options: { label: string; href: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => (
          <li key={option.href}>
            <Link
              href={option.href}
              aria-current={option.active ? "page" : undefined}
              className={`rounded-full border px-3 py-1 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                option.active
                  ? "border-blue-700 bg-blue-700 text-white"
                  : "border-gray-500 bg-white text-gray-900 hover:bg-gray-100"
              }`}
            >
              {option.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function StatusFilter({ filters }: { filters: SubscriptionFilters }) {
  return (
    <FilterNav
      label="Filtrar por estado"
      options={STATUS_FILTERS.map(({ label, status }) => ({
        label,
        href: subscriptionsHref({ ...filters, status }),
        active: status === filters.status,
      }))}
    />
  );
}

function CategoryFilter({
  filters,
  categories,
}: {
  filters: SubscriptionFilters;
  categories: CategoryView[];
}) {
  const options = [{ id: null, name: "Todas las categorías" }, ...categories];
  return (
    <FilterNav
      label="Filtrar por categoría"
      options={options.map(({ id, name }) => ({
        label: name,
        href: subscriptionsHref({ ...filters, categoryId: id }),
        active: id === filters.categoryId,
      }))}
    />
  );
}

/** RF-07: ordenadas por próxima renovación (el orden lo da el caso de uso). */
function SubscriptionsTable({
  subscriptions,
  categories,
  filters,
}: {
  subscriptions: SubscriptionView[];
  categories: CategoryView[];
  filters: SubscriptionFilters;
}) {
  if (subscriptions.length === 0) {
    return <p className="text-gray-700">{emptyListMessage(filters)}</p>;
  }

  // La columna aparece cuando hay categorías: sin ninguna, diría "Sin categoría" en cada fila.
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  const showCategory = categories.length > 0;

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse bg-white text-left text-sm">
        <caption className="sr-only">Tus suscripciones</caption>
        <thead>
          <tr className="border-b border-gray-300">
            <th scope="col" className="p-2">
              Nombre
            </th>
            {showCategory && (
              <th scope="col" className="p-2">
                Categoría
              </th>
            )}
            <th scope="col" className="p-2">
              Importe
            </th>
            <th scope="col" className="p-2">
              Ciclo
            </th>
            <th scope="col" className="p-2">
              Próxima renovación
            </th>
            <th scope="col" className="p-2">
              Costo mensual
            </th>
            <th scope="col" className="p-2">
              Estado
            </th>
            <th scope="col" className="p-2">
              Acciones
            </th>
          </tr>
        </thead>
        <tbody>
          {subscriptions.map((subscription) => (
            <tr key={subscription.id} className="border-b border-gray-200">
              <th scope="row" className="p-2 font-medium">
                {subscription.name}
              </th>
              {showCategory && (
                <td className="p-2">
                  {(subscription.categoryId && categoryNames.get(subscription.categoryId)) ??
                    "Sin categoría"}
                </td>
              )}
              <td className="p-2">
                {formatMoney(subscription.amountCents, subscription.currency)}
              </td>
              <td className="p-2">{cycleLabel(subscription.cycle)}</td>
              <td className="p-2">
                {subscription.nextRenewal ? formatDate(subscription.nextRenewal) : "No se renueva"}
              </td>
              <td className="p-2">
                {subscription.status === "active"
                  ? formatMoney(subscription.monthlyCostCents, subscription.currency)
                  : "—"}
              </td>
              <td className="p-2">{statusLabel(subscription.status)}</td>
              <td className="p-2">
                <SubscriptionActions
                  id={subscription.id}
                  name={subscription.name}
                  status={subscription.status}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function emptyListMessage({ status, categoryId }: SubscriptionFilters): string {
  if (categoryId !== null) return "No hay suscripciones con esos filtros.";
  if (status !== null) return "No hay suscripciones con ese estado.";
  return "Todavía no cargaste suscripciones.";
}
