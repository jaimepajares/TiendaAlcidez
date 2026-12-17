import type { CompraRecepcion } from '../../../domain/entities/CompraRecepcion';
import type { CompraRecepcionRepositoryPort } from '../../ports/CompraRecepcionRepositoryPort';

export class ListarCompraRecepcionesPorOrden {
  constructor(private readonly recepciones: CompraRecepcionRepositoryPort) {}
  async ejecutar(ordenId: string): Promise<CompraRecepcion[]> {
    return this.recepciones.listarPorOrden(ordenId);
  }
}
