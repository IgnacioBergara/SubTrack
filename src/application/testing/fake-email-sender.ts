import type { Email, EmailSender } from "../ports/email-sender";

/** Doble de EmailSender: guarda los mails enviados y puede fallar a pedido. */
export class FakeEmailSender implements EmailSender {
  readonly sent: Email[] = [];
  /** Si devuelve true para un mail, el envío lanza en vez de guardarlo. */
  failWhen: ((email: Email) => boolean) | null = null;

  async send(email: Email): Promise<void> {
    if (this.failWhen?.(email)) throw new Error(`Email provider rejected ${email.to}`);
    this.sent.push(email);
  }
}
