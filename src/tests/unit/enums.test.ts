import { describe, expect, it } from 'vitest';
import {
  estadoClienteEnum,
  estadoDocumentoEnum,
  estadoProveedorEnum,
  estadoTransmisionDteEnum,
  tipoContactoEnum,
  tipoCuentaBancoEnum,
  tipoDireccionEnum,
  tipoImpuestoEnum,
  tipoPagoEnum,
  tipoPersonaEnum,
} from '../../infrastructure/persistence/schema';

describe('enums de PostgreSQL', () => {
  it('declaran los valores del modelo de datos v2', () => {
    expect(tipoPersonaEnum.enumValues).toEqual(['natural', 'juridica']);
    expect(estadoClienteEnum.enumValues).toEqual([
      'activo',
      'suspendido',
      'bloqueado_mora',
      'bloqueado_exceso_credito',
    ]);
    expect(estadoProveedorEnum.enumValues).toEqual(['activo', 'inactivo', 'bloqueado']);
    expect(tipoDireccionEnum.enumValues).toEqual(['fiscal', 'envio', 'sucursal', 'recoleccion']);
    expect(tipoContactoEnum.enumValues).toEqual([
      'compras',
      'pagos',
      'logistica',
      'ventas',
      'facturacion',
      'soporte',
      'general',
    ]);
    expect(tipoCuentaBancoEnum.enumValues).toEqual(['ahorro', 'corriente']);
    expect(tipoImpuestoEnum.enumValues).toEqual([
      'iva',
      'retencion_renta',
      'retencion_iva',
      'percepcion',
      'otro',
    ]);
    expect(tipoPagoEnum.enumValues).toEqual(['contado', 'credito']);
    expect(estadoDocumentoEnum.enumValues).toEqual([
      'borrador',
      'pendiente_aprobacion',
      'aprobado',
      'enviado',
      'parcial',
      'completado',
      'anulado',
      'revision_discrepancia',
    ]);
    expect(estadoTransmisionDteEnum.enumValues).toEqual([
      'pendiente',
      'enviado',
      'aceptado',
      'rechazado',
      'contingencia',
    ]);
  });
});
