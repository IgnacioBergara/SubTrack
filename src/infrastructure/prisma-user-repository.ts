import { Prisma, type PrismaClient } from "@prisma/client";
import {
  type AlertRecipient,
  EmailAlreadyTakenError,
  type NewUser,
  type PlanChangeOutcome,
  type UserRepository,
} from "@/application/ports/user-repository";
import type { Plan } from "@/domain/plan-limit";
import type { User } from "@/domain/user";

/** Código de Prisma para violación de un índice único. */
const UNIQUE_CONSTRAINT_VIOLATION = "P2002";

/** Solo las columnas que el dominio conoce; createdAt queda en la base. */
const USER_FIELDS = { id: true, email: true, passwordHash: true } as const;

/** UserRepository sobre Postgres con Prisma. */
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email }, select: USER_FIELDS });
  }

  findById(userId: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id: userId }, select: USER_FIELDS });
  }

  async create(data: NewUser): Promise<User> {
    try {
      return await this.prisma.user.create({ data, select: USER_FIELDS });
    } catch (error) {
      if (isUniqueViolation(error)) throw new EmailAlreadyTakenError(data.email);
      throw error;
    }
  }

  async findPlan(userId: string): Promise<Plan> {
    // El userId sale de una sesión válida: si el usuario no existe, es un error de verdad.
    const { plan } = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { plan: true },
    });
    return plan;
  }

  async changePlanIfNewer(
    userId: string,
    plan: Plan,
    occurredAt: Date,
    gatewaySubscriptionId: string | null,
  ): Promise<PlanChangeOutcome> {
    // La condición de "más nuevo" va en el mismo UPDATE: dos entregas simultáneas del
    // mismo evento no pueden aplicarse las dos.
    const { count } = await this.prisma.user.updateMany({
      where: {
        id: userId,
        OR: [{ planChangedAt: null }, { planChangedAt: { lt: occurredAt } }],
      },
      data: { plan, planChangedAt: occurredAt, gatewaySubscriptionId },
    });
    if (count === 1) return "changed";

    // No se tocó ninguna fila: o el usuario no existe, o ya tenía un cambio igual o más nuevo.
    const exists = await this.prisma.user.count({ where: { id: userId } });
    return exists ? "stale" : "not_found";
  }

  async findGatewaySubscriptionId(userId: string): Promise<string | null> {
    const { gatewaySubscriptionId } = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { gatewaySubscriptionId: true },
    });
    return gatewaySubscriptionId;
  }

  async findAlertRecipients(): Promise<AlertRecipient[]> {
    // RF-14: los avisos por email son del plan Pro.
    const rows = await this.prisma.user.findMany({
      where: { plan: "pro" },
      select: { id: true, email: true, alertDaysBefore: true },
    });
    return rows.map(({ id, ...recipient }) => ({ userId: id, ...recipient }));
  }

  async findAlertSettings(userId: string): Promise<{ plan: Plan; alertDaysBefore: number }> {
    // Igual que findPlan: el userId sale de una sesión válida.
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { plan: true, alertDaysBefore: true },
    });
  }

  async updateAlertDaysBefore(userId: string, days: number): Promise<void> {
    // El CHECK de la base rechaza un valor fuera de 1 a 30 aunque se saltee el dominio.
    await this.prisma.user.update({ where: { id: userId }, data: { alertDaysBefore: days } });
  }

  async delete(userId: string): Promise<void> {
    // Las claves foráneas con ON DELETE CASCADE borran en la misma sentencia sesiones,
    // categorías, suscripciones y sus avisos. deleteMany no falla si el usuario ya no está.
    await this.prisma.user.deleteMany({ where: { id: userId } });
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === UNIQUE_CONSTRAINT_VIOLATION
  );
}
