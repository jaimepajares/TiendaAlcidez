import type { CompraRecepcion } from '../../domain/entities/CompraRecepcion';

export interface CompraRecepcionRepositoryPort {
  /**
   * Registra una recepción y actualiza el estado de la orden en la misma transacción.
   * Rechaza si alguna línea excede la cantidad ordenada (considerando recepciones previas).
   */
  registrar(recepcion: CompraRecepcion): Promise<CompraRecepcion>;
  buscarPorId(id: string): Promise<CompraRecepcion | null>;
  listarPorOrden(ordenId: string): Promise<CompraRecepcion[]>;
}
