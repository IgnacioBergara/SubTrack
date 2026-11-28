import type { PrismaClient } from "@prisma/client";
import type {
  NewSubscription,
  SubscriptionRepository,
} from "@/application/ports/subscription-repository";
import type { Subscription } from "@/domain/subscription";

/** SubscriptionRepository sobre Postgres con Prisma. */
export class PrismaSubscriptionRepository implements SubscriptionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(_data: NewSubscription): Promise<Subscription> {
    throw new Error("Not implemented");
  }
}
