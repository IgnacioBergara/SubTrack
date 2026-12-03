import type { PrismaClient } from "@prisma/client";
import type {
  RenewalAlertKey,
  RenewalAlertRepository,
} from "@/application/ports/renewal-alert-repository";
import { fromIsoDate } from "./prisma/date-column";

/** RenewalAlertRepository sobre Postgres: el índice único de renewal_alerts decide quién reserva. */
export class PrismaRenewalAlertRepository implements RenewalAlertRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async claim({ subscriptionId, renewalDate }: RenewalAlertKey, claimedAt: Date): Promise<boolean> {
    // skipDuplicates es un INSERT ... ON CONFLICT DO NOTHING: si dos corridas compiten,
    // la base inserta una sola fila y la otra ve count 0, sin excepciones de por medio.
    const { count } = await this.prisma.renewalAlert.createMany({
      data: [{ subscriptionId, renewalDate: fromIsoDate(renewalDate), claimedAt }],
      skipDuplicates: true,
    });
    return count === 1;
  }

  async release({ subscriptionId, renewalDate }: RenewalAlertKey): Promise<void> {
    await this.prisma.renewalAlert.deleteMany({
      where: { subscriptionId, renewalDate: fromIsoDate(renewalDate) },
    });
  }
}
