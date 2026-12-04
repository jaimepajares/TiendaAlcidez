import type { Proveedor } from '../../../domain/entities/Proveedor';
import type { ProveedorRepositoryPort } from '../../ports/ProveedorRepositoryPort';

/**
 * Listado de proveedores (T8 de `Docs/plan_implementacion.md`).
 *
 * La lectura no exige permiso en Fase 1: la autenticación completa queda fuera
 * de alcance (D11) y no hay permiso de lectura sembrado.
 */
export class ListarProveedores {
  constructor(private readonly proveedores: ProveedorRepositoryPort) {}

  ejecutar(): Promise<Proveedor[]> {
    return this.proveedores.listar();
  }
}
