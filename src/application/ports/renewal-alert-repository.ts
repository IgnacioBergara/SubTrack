/** RN-09: un aviso por renovación, identificado por la suscripción y la fecha que renueva. */
export interface RenewalAlertKey {
  subscriptionId: string;
  /** Fecha ISO `YYYY-MM-DD` de la renovación avisada. */
  renewalDate: string;
}

/**
 * RN-09: registro de los avisos ya generados. La implementación real lo garantiza con un
 * índice único, así dos corridas del proceso nunca reservan el mismo aviso.
 */
export interface RenewalAlertRepository {
  /** true si esta llamada reservó el aviso; false si ya estaba reservado o enviado. */
  claim(key: RenewalAlertKey, claimedAt: Date): Promise<boolean>;
  /** Libera una reserva cuyo envío falló, para que la próxima corrida lo reintente. */
  release(key: RenewalAlertKey): Promise<void>;
}
