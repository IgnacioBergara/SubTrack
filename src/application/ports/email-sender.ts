/** Un mail de texto plano para un solo destinatario. */
export interface Email {
  to: string;
  subject: string;
  text: string;
}

/**
 * RF-14: envío de mails detrás de una interfaz, para que el caso de uso no conozca al
 * proveedor y los tests usen un doble. Lanza si el envío falla.
 */
export interface EmailSender {
  send(email: Email): Promise<void>;
}
