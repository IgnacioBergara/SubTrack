import type { SubscriptionStatus } from "@/domain/subscription";

export interface SubscriptionFilters {
  status: SubscriptionStatus | null;
  categoryId: string | null;
}

/** RF-07: el link al listado con sus filtros; null es "sin filtrar". */
export function subscriptionsHref({ status, categoryId }: SubscriptionFilters): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (categoryId) params.set("categoryId", categoryId);
  const query = params.toString();
  return query ? `/subscriptions?${query}` : "/subscriptions";
}
