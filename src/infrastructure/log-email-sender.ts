import type { Email, EmailSender } from "@/application/ports/email-sender";

/**
 * RF-14: EmailSender que escribe cada mail en el log en vez de mandarlo. Alcanza para
 * desarrollo y para el portfolio; un proveedor real se enchufa con otro adaptador.
 */
export class LogEmailSender implements EmailSender {
  constructor(private readonly log: (line: string) => void = console.info) {}

  async send(email: Email): Promise<void> {
    // Pendiente (RF-14)
    void [this.log, email];
    throw new Error("Not implemented");
  }
}
