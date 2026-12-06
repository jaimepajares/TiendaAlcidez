import type { CompraOrden } from '../../domain/entities/CompraOrden';

export interface CompraOrdenRepositoryPort {
  crear(orden: CompraOrden): Promise<CompraOrden>;
  actualizar(orden: CompraOrden): Promise<CompraOrden>;
  buscarPorId(id: string): Promise<CompraOrden | null>;
  listar(): Promise<CompraOrden[]>;
  /** True cuando existen recepciones o facturas vinculadas (inmutabilidad T14). */
  tieneDocumentosVinculados(id: string): Promise<boolean>;
}
