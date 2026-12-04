import type { Proveedor } from '../../domain/entities/Proveedor';

/**
 * Persistencia de proveedores (T7 de `Docs/plan_implementacion.md`).
 *
 * El agregado incluye contactos, direcciones y cuentas bancarias, que viven en
 * tablas propias. `crear` y `actualizar` escriben todo el agregado en una sola
 * transacción y devuelven la entidad rehidratada con los valores efectivos.
 */
export interface ProveedorRepositoryPort {
  crear(proveedor: Proveedor): Promise<Proveedor>;
  actualizar(proveedor: Proveedor): Promise<Proveedor>;
  buscarPorId(id: string): Promise<Proveedor | null>;
  listar(): Promise<Proveedor[]>;
}
