import type { Plan } from "@/domain/plan-limit";
import type { User } from "@/domain/user";

export interface NewUser {
  email: string;
  passwordHash: string;
}

/** Persistencia de usuarios. La implementación real usa Prisma; en tests, un doble en memoria. */
export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  /** RF-16: el usuario con ese id, o null si ya no existe. */
  findById(userId: string): Promise<User | null>;
  /** Lanza EmailAlreadyTakenError si el email ya existe (la base lo garantiza con un índice único). */
  create(data: NewUser): Promise<User>;
  /** RN-07: el plan del usuario. Toda cuenta empieza en Free. */
  findPlan(userId: string): Promise<Plan>;
  /**
   * RF-13: cambia el plan solo si `occurredAt` es posterior al último cambio aplicado,
   * en la misma consulta que escribe. Así un evento repetido o atrasado no hace nada.
   * RF-16: guarda junto con el plan el id de la suscripción en la pasarela (null al volver a Free).
   */
  changePlanIfNewer(
    userId: string,
    plan: Plan,
    occurredAt: Date,
    gatewaySubscriptionId: string | null,
  ): Promise<PlanChangeOutcome>;
  /** RF-16: la suscripción Pro vigente en la pasarela, o null si no tiene. */
  findGatewaySubscriptionId(userId: string): Promise<string | null>;
  /** RF-14: los usuarios Pro, que son los que reciben avisos, con su email y su N (RN-09). */
  findAlertRecipients(): Promise<AlertRecipient[]>;
  /** RF-14: el plan y el N del usuario, para mostrar su configuración de avisos. */
  findAlertSettings(userId: string): Promise<{ plan: Plan; alertDaysBefore: number }>;
  /** RN-09: guarda un N ya validado por el dominio. */
  updateAlertDaysBefore(userId: string, days: number): Promise<void>;
  /**
   * RF-16: borra el usuario y, en el mismo paso, todo lo suyo: sesiones, suscripciones,
   * categorías y avisos. Si ya no existe, no hace nada.
   */
  delete(userId: string): Promise<void>;
}

/** RF-14: a quién avisar y con cuántos días de anticipación. */
export interface AlertRecipient {
  userId: string;
  email: string;
  alertDaysBefore: number;
}

/** changed: se aplicó · stale: había un cambio igual o más nuevo · not_found: no existe. */
export type PlanChangeOutcome = "changed" | "stale" | "not_found";

export class EmailAlreadyTakenError extends Error {
  constructor(email: string) {
    super(`Email already taken: ${email}`);
    this.name = "EmailAlreadyTakenError";
  }
}
