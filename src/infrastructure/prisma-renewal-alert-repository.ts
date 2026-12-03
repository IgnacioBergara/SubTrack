import type { PrismaClient } from "@prisma/client";
import type {
  RenewalAlertKey,
  RenewalAlertRepository,
} from "@/application/ports/renewal-alert-repository";

/** RenewalAlertRepository sobre Postgres: el índice único de renewal_alerts decide quién reserva. */
export class PrismaRenewalAlertRepository implements RenewalAlertRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async claim(key: RenewalAlertKey, claimedAt: Date): Promise<boolean> {
    // Pendiente (RF-14)
    void [this.prisma, key, claimedAt];
    throw new Error("Not implemented");
  }

  async release(key: RenewalAlertKey): Promise<void> {
    // Pendiente (RF-14)
    void key;
    throw new Error("Not implemented");
  }
}
