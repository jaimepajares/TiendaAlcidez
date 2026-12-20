import type { DtePort } from '../../ports/DtePort';
import type { DteTransmisionRecord, DteTransmisionRepositoryPort } from '../../ports/DteTransmisionRepositoryPort';
import type { VentaFacturaRepositoryPort } from '../../ports/VentaFacturaRepositoryPort';
import { NotFoundError } from '../../../domain/errors/NotFoundError';

export type TipoDocumentoDte = 'venta_factura';

export interface TransmitirDteInput {
  documentoTipo: TipoDocumentoDte;
  documentoId: string;
  actorId?: string | null;
}

export class TransmitirDte {
  constructor(
    private readonly dte: DtePort,
    private readonly transmisiones: DteTransmisionRepositoryPort,
    private readonly facturas: VentaFacturaRepositoryPort,
  ) {}

  async ejecutar(input: TransmitirDteInput): Promise<DteTransmisionRecord> {
    if (input.documentoTipo !== 'venta_factura') {
      throw new Error(`Tipo de documento DTE no soportado: ${input.documentoTipo}`);
    }
    const factura = await this.facturas.buscarPorId(input.documentoId);
    if (!factura) throw new NotFoundError(`Factura de venta no encontrada: ${input.documentoId}`);

    const s = factura.toSnapshot();
    const resultado = await this.dte.transmitir({
      documentoTipo: input.documentoTipo,
      documentoId: input.documentoId,
      payload: {
        tipoDte: s.tipoDte,
        numeroCorrelativo: s.numeroCorrelativo,
        numeroControl: s.numeroControl,
        fechaEmision: s.fechaEmision,
        monedaCodigo: s.monedaCodigo,
        clienteId: s.clienteId,
        total: s.total,
        estado: s.estado,
      },
    });

    return this.transmisiones.registrar({
      documentoTipo: input.documentoTipo,
      documentoId: input.documentoId,
      estado: resultado.estado,
      codigoGeneracion: resultado.codigoGeneracion ?? null,
      selloRecibido: resultado.selloRecibido ?? null,
      mensaje: resultado.mensaje ?? null,
      respuesta: resultado.respuesta ?? null,
      actorId: input.actorId ?? null,
    });
  }
}
