import { Money } from '../../../domain/value-objects/Money';
import { VentaOrden, type CrearVentaOrdenInput as CrearEntidadInput } from '../../../domain/entities/VentaOrden';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import type { ClienteRepositoryPort } from '../../ports/ClienteRepositoryPort';
import type { VentaOrdenRepositoryPort } from '../../ports/VentaOrdenRepositoryPort';
import type { PermissionGuard } from '../../services/PermissionGuard';

export interface CrearVentaOrdenInput extends Omit<CrearEntidadInput, 'createdBy' | 'updatedBy'> {
  usuarioId: string;
}

/**
 * Crea una orden de venta aplicando RN-VEN-01 cuando el pago es a crédito.
 *
 * RN-VEN-01: saldo CxC + órdenes confirmadas no facturadas + nueva orden <= límite de crédito.
 * Si se excede, se exige permiso `venta.credito.aprobar` (rol Gerente de Créditos).
 */
export class CrearVentaOrden {
  constructor(
    private readonly ordenes: VentaOrdenRepositoryPort,
    private readonly clientes: ClienteRepositoryPort,
    private readonly permisos: PermissionGuard,
  ) {}

  async ejecutar(input: CrearVentaOrdenInput): Promise<VentaOrden> {
    const cliente = await this.clientes.buscarPorId(input.clienteId);
    if (!cliente) throw new NotFoundError(`Cliente no encontrado: ${input.clienteId}`);
    if (!cliente.activo || cliente.estado !== 'activo') {
      throw new ValidationError('No se puede crear orden de venta para un cliente inactivo o no activo');
    }

    let orden: VentaOrden;
    try {
      orden = VentaOrden.crear({ ...input, createdBy: input.usuarioId, updatedBy: input.usuarioId });
    } catch (error) {
      throw new ValidationError((error as Error).message);
    }

    if (orden.tipoPago === 'credito') {
      await this.validarCredito(orden, cliente.limiteCredito, input.usuarioId);
    }

    return this.ordenes.crear(orden);
  }

  private async validarCredito(orden: VentaOrden, limite: Money, usuarioId: string): Promise<void> {
    const exposicion = await this.ordenes.obtenerExposicionCredito(orden.clienteId, orden.id);
    const saldoCxc = Money.fromDecimalString(normalizarDecimal(exposicion.saldoCxcPendiente));
    const confirmadas = Money.fromDecimalString(normalizarDecimal(exposicion.totalOrdenesConfirmadasNoFacturadas));
    const comprometido = saldoCxc.add(confirmadas).add(orden.total);

    if (comprometido.cents > limite.cents) {
      // RN-VEN-01: excede límite => requiere aprobación expresa de gerente de créditos.
      await this.permisos.assert(usuarioId, 'venta.credito.aprobar');
    }
  }
}

function normalizarDecimal(valor: string): string {
  const n = String(valor).trim();
  if (n === '' || n === '0') return '0';
  if (/^-?\d+(\.\d+)?$/.test(n)) return n;
  return '0';
}
