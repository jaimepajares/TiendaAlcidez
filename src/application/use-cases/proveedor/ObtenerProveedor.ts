import type { Proveedor } from '../../../domain/entities/Proveedor';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import type { ProveedorRepositoryPort } from '../../ports/ProveedorRepositoryPort';

/**
 * Consulta de un proveedor por id (T8 de `Docs/plan_implementacion.md`).
 *
 * La lectura no exige permiso en Fase 1: la autenticación completa queda fuera
 * de alcance (D11) y no hay permiso de lectura sembrado.
 */
export class ObtenerProveedor {
  constructor(private readonly proveedores: ProveedorRepositoryPort) {}

  async ejecutar(id: string): Promise<Proveedor> {
    const proveedor = await this.proveedores.buscarPorId(id);
    if (!proveedor) {
      throw new NotFoundError(`Proveedor no encontrado: ${id}`);
    }
    return proveedor;
  }
}
