import type { Email, EmailSender } from "@/application/ports/email-sender";

/**
 * RF-14: EmailSender que escribe cada mail en el log en vez de mandarlo. Alcanza para
 * desarrollo y para el portfolio; un proveedor real se enchufa con otro adaptador.
 */
export class LogEmailSender implements EmailSender {
  // console.info se busca en cada envío, no al construir: así un spy puesto después lo ve.
  constructor(private readonly log: (line: string) => void = (line) => console.info(line)) {}

  async send(email: Email): Promise<void> {
    // Una sola entrada por mail, así no se mezclan con otras líneas del log.
    this.log(`[email] to=${email.to} subject=${email.subject}\n${email.text}`);
  }
}
