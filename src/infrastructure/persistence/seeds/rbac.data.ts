/**
 * Datos semilla de RBAC (T3 de `Docs/plan_implementacion.md`).
 *
 * Los roles y permisos se siembran por seed; no hay UI de administración en
 * Fase 1 (supuesto A4 de `Docs/modelo_datos_v2.md`). Es data pura: no importa
 * Drizzle ni toca la base de datos, y se puede probar sin PostgreSQL.
 *
 * Los permisos sembrados son los relevantes de la especificación. Los roles
 * reflejan los perfiles nombrados en `Docs/especificaci_n_t_cnica_de_m_dulos_erp.md`
 * (Administrador, Gerencia Financiera, Gerente de Créditos, Tesorería) más los
 * perfiles operativos de ventas y compras.
 */

export interface PermisoSeed {
  codigo: string;
  descripcion: string;
}

export interface RolSeed {
  nombre: string;
  descripcion: string;
  /** Códigos de permiso que se asignan al rol. */
  permisos: readonly string[];
}

export const permisos: readonly PermisoSeed[] = [
  { codigo: 'cliente.crear', descripcion: 'Crear clientes' },
  {
    codigo: 'cliente.credito.aprobar',
    descripcion: 'Aprobar cambios de límite o plazo de crédito',
  },
  { codigo: 'proveedor.crear', descripcion: 'Crear proveedores' },
  {
    codigo: 'proveedor.cuenta.aprobar',
    descripcion: 'Homologar cuentas bancarias de proveedores',
  },
  { codigo: 'compra.requisicion.crear', descripcion: 'Crear y editar requisiciones de compra' },
  {
    codigo: 'compra.requisicion.aprobar',
    descripcion: 'Aprobar o anular requisiciones de compra',
  },
  { codigo: 'compra.orden.crear', descripcion: 'Crear y editar órdenes de compra' },
  { codigo: 'compra.orden.aprobar', descripcion: 'Aprobar o anular órdenes de compra' },
  { codigo: 'compra.recepcion.registrar', descripcion: 'Registrar recepciones de mercadería' },
  { codigo: 'compra.factura.registrar', descripcion: 'Registrar facturas de proveedor' },
  { codigo: 'venta.crear', descripcion: 'Crear cotizaciones y órdenes de venta' },
  { codigo: 'venta.credito.aprobar', descripcion: 'Aprobar órdenes de venta que exceden el límite de crédito' },
  { codigo: 'venta.emitir', descripcion: 'Emitir facturas de venta' },
  { codigo: 'venta.anular', descripcion: 'Anular documentos de venta' },
  { codigo: 'venta.nota', descripcion: 'Emitir notas de crédito y débito de venta' },
  { codigo: 'finanzas.cobro.registrar', descripcion: 'Registrar cobros de CxC' },
  { codigo: 'finanzas.pago.registrar', descripcion: 'Registrar pagos de CxP' },
  { codigo: 'finanzas.mora.evaluar', descripcion: 'Evaluar mora y suspensión automática de crédito' },
  { codigo: 'finanzas.reporte.ver', descripcion: 'Ver reportes de aging y pendientes de CxC/CxP' },
];

export const roles: readonly RolSeed[] = [
  {
    nombre: 'Administrador',
    descripcion: 'Acceso completo a los módulos implementados',
    permisos: [
      'cliente.crear',
      'cliente.credito.aprobar',
      'proveedor.crear',
      'proveedor.cuenta.aprobar',
      'compra.requisicion.crear',
      'compra.requisicion.aprobar',
      'compra.orden.crear',
      'compra.orden.aprobar',
      'compra.recepcion.registrar',
      'compra.factura.registrar',
      'venta.crear',
      'venta.credito.aprobar',
      'venta.emitir',
      'venta.anular',
      'venta.nota',
      'finanzas.cobro.registrar',
      'finanzas.pago.registrar',
      'finanzas.mora.evaluar',
      'finanzas.reporte.ver',
    ],
  },
  {
    nombre: 'Gerencia Financiera',
    descripcion: 'Aprueba cambios de crédito de clientes (RN-CLI-02) y gestiona finanzas',
    permisos: ['cliente.credito.aprobar', 'finanzas.cobro.registrar', 'finanzas.pago.registrar', 'finanzas.mora.evaluar', 'finanzas.reporte.ver'],
  },
  {
    nombre: 'Gerente de Créditos',
    descripcion: 'Aprueba excepciones de crédito (RN-VEN-01)',
    permisos: ['cliente.credito.aprobar', 'venta.credito.aprobar'],
  },
  {
    nombre: 'Tesorería',
    descripcion: 'Homologa cuentas bancarias de proveedores y registra pagos/cobros',
    permisos: ['proveedor.cuenta.aprobar', 'finanzas.cobro.registrar', 'finanzas.pago.registrar', 'finanzas.reporte.ver'],
  },
  {
    nombre: 'Ventas',
    descripcion: 'Gestiona clientes y operaciones de venta',
    permisos: ['cliente.crear', 'venta.crear', 'venta.emitir', 'venta.nota'],
  },
  {
    nombre: 'Compras',
    descripcion: 'Gestiona proveedores y operaciones de compra',
    permisos: [
      'proveedor.crear',
      'compra.requisicion.crear',
      'compra.orden.crear',
      'compra.recepcion.registrar',
      'compra.factura.registrar',
    ],
  },
];

export interface UsuarioSeed {
  /** UUID fijo para que el README y las pruebas manuales sean estables. */
  id: string;
  email: string;
  nombre: string;
  /** Nombre exacto del rol a asignar. */
  rol: string;
}

/**
 * Usuario de demostración para probar la API localmente con el encabezado
 * `x-usuario-id` (la autenticación real queda fuera de Fase 1, D11).
 *
 * No tiene credenciales: es solo un ancla de RBAC para el entorno local. El
 * job de migración de producción no ejecuta seeds, así que no llega a Cloud Run.
 */
export const usuarios: readonly UsuarioSeed[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@tienda.local',
    nombre: 'Administrador Demo',
    rol: 'Administrador',
  },
];
