/**
 * Puerto mínimo para verificar la disponibilidad de la base de datos desde el
 * endpoint de readiness, sin acoplar la capa HTTP a Drizzle/`postgres.js`.
 */
export interface DatabaseHealthPort {
  ping(): Promise<void>;
}
