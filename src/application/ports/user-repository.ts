import type { Plan } from "@/domain/plan-limit";
import type { User } from "@/domain/user";

export interface NewUser {
  email: string;
  passwordHash: string;
}

/** Persistencia de usuarios. La implementación real usa Prisma; en tests, un doble en memoria. */
export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  /** Lanza EmailAlreadyTakenError si el email ya existe (la base lo garantiza con un índice único). */
  create(data: NewUser): Promise<User>;
  /** RN-07: el plan del usuario. Toda cuenta empieza en Free. */
  findPlan(userId: string): Promise<Plan>;
  /**
   * RF-13: cambia el plan solo si `occurredAt` es posterior al último cambio aplicado,
   * en la misma consulta que escribe. Así un evento repetido o atrasado no hace nada.
   */
  changePlanIfNewer(userId: string, plan: Plan, occurredAt: Date): Promise<PlanChangeOutcome>;
}

/** changed: se aplicó · stale: había un cambio igual o más nuevo · not_found: no existe. */
export type PlanChangeOutcome = "changed" | "stale" | "not_found";

export class EmailAlreadyTakenError extends Error {
  constructor(email: string) {
    super(`Email already taken: ${email}`);
    this.name = "EmailAlreadyTakenError";
  }
}
