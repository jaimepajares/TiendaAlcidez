import type { CompraRequisicion } from '../../domain/entities/CompraRequisicion';

/** Persistencia del agregado de requisición de compra (T11). */
export interface CompraRequisicionRepositoryPort {
  crear(requisicion: CompraRequisicion): Promise<CompraRequisicion>;
  actualizar(requisicion: CompraRequisicion): Promise<CompraRequisicion>;
  buscarPorId(id: string): Promise<CompraRequisicion | null>;
  listar(): Promise<CompraRequisicion[]>;
}
