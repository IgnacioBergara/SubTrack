import type { PrismaClient, Subscription as SubscriptionRow } from "@prisma/client";
import type {
  NewSubscription,
  SubscriptionChanges,
  SubscriptionFilter,
  SubscriptionRepository,
} from "@/application/ports/subscription-repository";
import { toIsoDate } from "@/domain/calendar-date";
import type { Subscription } from "@/domain/subscription";

/** SubscriptionRepository sobre Postgres con Prisma. */
export class PrismaSubscriptionRepository implements SubscriptionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create({ startDate, ...data }: NewSubscription): Promise<Subscription> {
    const row = await this.prisma.subscription.create({
      data: { ...data, startDate: fromIsoDate(startDate) },
    });
    return toDomain(row);
  }

  async findByUser(userId: string, filter: SubscriptionFilter = {}): Promise<Subscription[]> {
    // El índice por user_id hace que la consulta no recorra las suscripciones de otros.
    const rows = await this.prisma.subscription.findMany({
      where: { userId, ...(filter.status ? { status: filter.status } : {}) },
    });
    return rows.map(toDomain);
  }

  async findOwned(_userId: string, _id: string): Promise<Subscription | null> {
    throw new Error("Not implemented");
  }

  async updateOwned(
    _userId: string,
    _id: string,
    _changes: SubscriptionChanges,
  ): Promise<Subscription | null> {
    throw new Error("Not implemented");
  }

  async deleteOwned(_userId: string, _id: string): Promise<boolean> {
    throw new Error("Not implemented");
  }
}

/**
 * Prisma representa una columna DATE como la medianoche UTC de ese día.
 * Convertir siempre en UTC evita que la fecha se corra según la zona horaria del servidor.
 */
function fromIsoDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

function toDomain(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    amountCents: row.amountCents,
    currency: row.currency,
    cycle: row.cycle,
    startDate: toIsoDate(row.startDate),
    status: row.status,
  };
}
