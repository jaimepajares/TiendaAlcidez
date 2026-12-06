import type { CompraOrden } from '../../domain/entities/CompraOrden';

export interface CompraOrdenRepositoryPort {
  crear(orden: CompraOrden): Promise<CompraOrden>;
  actualizar(orden: CompraOrden): Promise<CompraOrden>;
  buscarPorId(id: string): Promise<CompraOrden | null>;
  listar(): Promise<CompraOrden[]>;
}
