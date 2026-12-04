import type { Proveedor } from '../../../domain/entities/Proveedor';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { AuditRepositoryPort } from '../../ports/AuditRepositoryPort';
import type { ProveedorRepositoryPort } from '../../ports/ProveedorRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';

export interface HomologarCuentaProveedorInput {
  usuarioId: string;
  proveedorId: string;
  cuentaId: string;
}

/**
 * Homologación de una cuenta bancaria de proveedor (T8 de
 * `Docs/plan_implementacion.md`).
 *
 * RN-PROV-02: solo las cuentas homologadas pueden usarse en pagos (Fase 4). El
 * flujo exige `proveedor.cuenta.aprobar`; el resto de la edición del proveedor
 * no puede activar este campo.
 */
export class HomologarCuentaProveedor {
  constructor(
    private readonly proveedores: ProveedorRepositoryPort,
    private readonly auditoria: AuditRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: HomologarCuentaProveedorInput): Promise<Proveedor> {
    await this.permisos.assert(input.usuarioId, 'proveedor.cuenta.aprobar');

    const antes = await this.proveedores.buscarPorId(input.proveedorId);
    if (!antes) {
      throw new NotFoundError(`Proveedor no encontrado: ${input.proveedorId}`);
    }

    if (!antes.cuentasBancarias.some((cuenta) => cuenta.id === input.cuentaId)) {
      throw new NotFoundError(
        `Cuenta bancaria no encontrada: ${input.cuentaId} en proveedor ${input.proveedorId}`,
      );
    }

    let entidad: Proveedor;
    try {
      entidad = antes.homologarCuenta(input.cuentaId, input.usuarioId);
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }

    const actualizado = await this.proveedores.actualizar(entidad);

    await this.auditoria.record({
      actorId: input.usuarioId,
      entidad: 'proveedor',
      entidadId: actualizado.id,
      accion: 'homologar_cuenta',
      cambios: {
        cuentaId: input.cuentaId,
        homologada: { antes: false, despues: true },
      },
    });

    return actualizado;
  }
}
