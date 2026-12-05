import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPlan, listCategories } from "@/infrastructure/container";
import { AppHeader } from "../_ui/app-header";
import { currentUserId } from "../_ui/current-user";
import { CategoryErrorsProvider, CategoryItem } from "./category-item";
import { NewCategoryForm } from "./new-category-form";

export const metadata: Metadata = { title: "Categorías · SubTrack" };

/**
 * RF-10: las categorías del usuario. Crearlas y renombrarlas es de Pro (RF-12); borrarlas
 * se puede en cualquier plan, así quien vuelve a Free puede ordenar lo que tenía.
 */
export default async function CategoriesPage() {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const [{ plan }, categories] = await Promise.all([
    getPlan({ userId }),
    listCategories({ userId }),
  ]);
  const isPro = plan === "pro";

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900">Categorías</h1>

        {isPro ? (
          <section aria-labelledby="new-category" className="flex flex-col gap-4">
            <h2 id="new-category" className="text-lg font-semibold">
              Nueva categoría
            </h2>
            <NewCategoryForm />
          </section>
        ) : (
          <p className="rounded-md border border-gray-300 bg-white p-4 text-gray-700">
            Las categorías son parte del plan Pro.{" "}
            <Link
              href="/billing"
              className="font-semibold text-blue-800 underline underline-offset-2"
            >
              Ver el plan Pro
            </Link>
          </p>
        )}

        {(isPro || categories.length > 0) && (
          <section aria-labelledby="categories" className="flex flex-col gap-4">
            <h2 id="categories" className="text-lg font-semibold">
              Tus categorías
            </h2>
            {categories.length === 0 ? (
              <p className="text-gray-700">Todavía no creaste categorías.</p>
            ) : (
              <CategoryErrorsProvider>
                <ul
                  aria-labelledby="categories"
                  className="flex flex-col divide-y divide-gray-200 rounded-md border border-gray-300 bg-white"
                >
                  {categories.map((category) => (
                    <CategoryItem
                      key={category.id}
                      id={category.id}
                      name={category.name}
                      canRename={isPro}
                    />
                  ))}
                </ul>
              </CategoryErrorsProvider>
            )}
          </section>
        )}
      </main>
    </>
  );
}
