export type EstadoTransmisionDte = 'pendiente' | 'enviado' | 'aceptado' | 'rechazado' | 'contingencia';

export interface DteDocumentoInput {
  documentoTipo: string;
  documentoId: string;
  payload: Record<string, unknown>;
}

export interface DteResultado {
  estado: EstadoTransmisionDte;
  codigoGeneracion?: string | null;
  selloRecibido?: string | null;
  mensaje?: string | null;
  respuesta?: Record<string, unknown> | null;
}

export interface DtePort {
  transmitir(input: DteDocumentoInput): Promise<DteResultado>;
}
