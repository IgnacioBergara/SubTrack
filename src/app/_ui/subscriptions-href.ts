import type { SubscriptionStatus } from "@/domain/subscription";

export interface SubscriptionFilters {
  status: SubscriptionStatus | null;
  categoryId: string | null;
}

/** RF-07: el link al listado con sus filtros; null es "sin filtrar". */
export function subscriptionsHref({ status, categoryId }: SubscriptionFilters): string {
  void status;
  void categoryId;
  throw new Error("Not implemented");
}
