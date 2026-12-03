import type { RenewalAlertKey, RenewalAlertRepository } from "../ports/renewal-alert-repository";

/** Doble de RenewalAlertRepository: una clave por suscripción y fecha, como el índice único. */
export class InMemoryRenewalAlertRepository implements RenewalAlertRepository {
  private readonly alerts = new Map<string, RenewalAlertKey>();

  async claim(key: RenewalAlertKey): Promise<boolean> {
    const id = idOf(key);
    if (this.alerts.has(id)) return false;
    this.alerts.set(id, { ...key });
    return true;
  }

  async release(key: RenewalAlertKey): Promise<void> {
    this.alerts.delete(idOf(key));
  }

  /** Solo para aserciones en tests. */
  all(): RenewalAlertKey[] {
    return [...this.alerts.values()];
  }
}

function idOf({ subscriptionId, renewalDate }: RenewalAlertKey): string {
  return `${subscriptionId}@${renewalDate}`;
}
