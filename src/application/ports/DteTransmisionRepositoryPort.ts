import type { EstadoTransmisionDte } from './DtePort';

export interface DteTransmisionRecord {
  id: string; documentoTipo: string; documentoId: string; estado: EstadoTransmisionDte; intentos: number;
  ultimoError: string | null; codigoGeneracion: string | null; selloRecibido: string | null; respuesta: unknown | null;
}

export interface RegistrarDteTransmisionInput {
  documentoTipo: string; documentoId: string; estado: EstadoTransmisionDte;
  codigoGeneracion?: string | null; selloRecibido?: string | null; mensaje?: string | null; respuesta?: unknown | null; actorId?: string | null;
}

export interface DteTransmisionRepositoryPort {
  registrar(input: RegistrarDteTransmisionInput): Promise<DteTransmisionRecord>;
  listarPorDocumento(documentoTipo: string, documentoId: string): Promise<DteTransmisionRecord[]>;
}
