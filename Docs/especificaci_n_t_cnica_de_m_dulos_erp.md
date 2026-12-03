# Especificación Funcional, Técnica y Reglas de Negocio - Módulos Core ERP
**Módulos Incluidos:** Clientes, Proveedores, Compras y Ventas  
**Estado:** Consolidado de Investigación  
**Fecha:** Octubre 2026  

---

## Índice
1. [Introducción y Arquitectura de Secuencia](#1-introducción-y-arquitectura-de-secuencia)
2. [Módulo de Clientes](#2-módulo-de-clientes)
3. [Módulo de Proveedores](#3-módulo-de-proveedores)
4. [Módulo de Compras](#4-módulo-de-compras)
5. [Módulo de Ventas](#5-módulo-de-ventas)
6. [Diseño de Base de Datos y Modelo Entidad-Relación](#6-diseño-de-base-de-datos-y-modelo-entidad-relación)
7. [Matriz de Integración y Reglas Cruzadas](#7-matriz-de-integración-y-reglas-cruzadas)

---

## 1. Introducción y Arquitectura de Secuencia

El diseño de este sistema integrado se fundamenta en un modelo de **dependencia de datos de cuatro fases**. La secuencia garantiza la integridad referencial y evita la refactorización de esquemas o lógica de negocio a medida que el sistema escala.

```text
Fase 1: Datos Maestros              Fase 2: Configuración          Fase 3: Operación            Fase 4: Finanzas
┌────────────────────────┐          ┌──────────────────────┐       ┌────────────────────┐       ┌──────────────────┐
│ Clientes / Proveedores ├─────────>│ Administración Base ├──────>│ Ventas / Compras   ├──────>│   CxC / CxP      │
└────────────────────────┘          └──────────────────────┘       └────────────────────┘       └──────────────────┘
```

---

## 2. Módulo de Clientes

### 2.1 Requerimientos Funcionales
* **Tipificación y Perfilamiento:**
  * Clasificación explícita de clientes como *Persona Natural* o *Persona Jurídica*.
  * Registro tributario obligatorio: NIT, NRC (Número de Registro de Contribuyente) y Documento de Identidad (DUI / Pasaporte).
* **Gestión Multicontacto y Multidirección:**
  * Soporte para múltiples contactos por cliente (Compras, Pagos, Logística) con nombre, teléfono, e-mail y cargo.
  * Almacenamiento de múltiples direcciones clasificadas por tipo (Fiscal, Envío/Despacho, Sucursal).
* **Condiciones Comerciales:**
  * Asignación de categoría/tipo de cliente (Mayorista, Minorista, Distribuidor, VIP) vinculada a listas de precios.
  * Asignación de zonas geográficas o rutas de entrega.
* **Gestión Crediticia:**
  * Configuración de Límite de Crédito (monto máximo permitido de deuda acumulada).
  * Configuración de Días de Plazo (ej. 15, 30, 60 días).
  * Estados del cliente: *Activo*, *Suspendido*, *Bloqueado por Mora*, *Bloqueado por Exceso de Crédito*.

### 2.2 Requerimientos Técnicos
* **Validaciones de Integridad:** Algoritmos de validación de formato para NIT, NRC y DUI previo a la persistencia.
* **Unicidad:** Restricción de clave única (Unique Index) por identificación tributaria (`nit_nrc`).
* **Auditoría:** Campos obligatorios `creado_por`, `fecha_creacion`, `modificado_por`, `fecha_modificacion`.

### 2.3 Reglas de Negocio
1. **RN-CLI-01:** No se puede emitir un documento de venta a crédito si el cliente se encuentra en estado *Bloqueado*.
2. **RN-CLI-02:** La modificación del límite de crédito o días de plazo requiere un rol de aprobación financiera (RBAC: *Gerencia Financiera* / *Administrador*).
3. **RN-CLI-03:** Un cliente con facturas vencidas en el módulo de CxC entra automáticamente en evaluación de suspensión de crédito.

---

## 3. Módulo de Proveedores

### 3.1 Requerimientos Funcionales
* **Perfil de la Entidad:**
  * Clasificación (*Persona Natural* / *Persona Jurídica*).
  * Registro y validación tributaria (NIT/NRC) para deducción de Crédito Fiscal e IVA, e identificación de agentes de retención/percepción.
  * Gestión de contactos directos (Ventas, Facturación, Soporte).
  * Registro de direcciones de recolección y fiscal.
* **Condiciones Financieras y Bancarias:**
  * Configuración de días de plazo autorizados para pagos (Contado, Crédito X días).
  * Registro de cuentas bancarias asociadas: Banco, Tipo de Cuenta, Número de Cuenta, Titular, Código SWIFT/IBAN.
  * Definición de moneda base de transacción.
* **Categorización:**
  * Clasificación del proveedor según tipo de servicio o bien (Materia Prima, Insumos, Servicios, Activos Fijos).

### 3.2 Requerimientos Técnicos
* **Seguridad de Datos Sensibles:** La actualización de números de cuenta bancaria requiere confirmación de dos factores o permisos de nivel Administrador/Tesorería.
* **Estructura Relacional:** Normalización de tablas en 3NF con soporte para N direcciones, N contactos y N cuentas bancarias.

### 3.3 Reglas de Negocio
1. **RN-PROV-01:** No se puede autorizar una Orden de Compra para un proveedor cuyo estado operativo sea *Inactivo* o *Bloqueado*.
2. **RN-PROV-02:** Los pagos por transferencia electrónica emitidos en CxP se limitan estrictamente a las cuentas bancarias previamente homologadas en el perfil del proveedor.

---

## 4. Módulo de Compras

### 4.1 Requerimientos Funcionales
* **Requisiciones de Compra:** Solicitudes internas de insumos con flujo de aprobación departamental.
* **Órdenes de Compra (OC):**
  * Generación de OC vinculadas a un proveedor maestro.
  * Detalle de líneas: Ítem/Servicio, cantidad, precio unitario acordado, impuestos (IVA, retenciones), descuentos.
  * Control de estados: *Borrador, Pendiente de Aprobación, Aprobada, Enviada, Recibida Parcialmente, Completada, Anulada*.
* **Recepción de Mercadería:** Registro de entredas en almacén con soporte de entrega parcial.
* **Registro de Facturas de Proveedor:** Carga de comprobante fiscal/DTE (Contado/Crédito) y aplicación de retenciones fiscales.
* **Validación Cruzada (*3-Way Matching*):** Verificación automática entre **Orden de Compra + Recepción de Mercadería + Factura del Proveedor**.

### 4.2 Requerimientos Técnicos
* **Control de Inmutabilidad:** Bloqueo de edición para Órdenes de Compra que posean recepciones parciales o facturas vinculadas.
* **Transaccionalidad:** El registro de facturas y recepciones debe ejecutarse dentro de transacciones ACID para evitar discrepancias de inventario y saldo en CxP.

### 4.3 Reglas de Negocio
1. **RN-COM-01:** Si el monto de la factura del proveedor difiere en un porcentaje mayor al límite tolerado (ej. > 2%) respecto al monto de la Orden de Compra, el documento entra en estado de *Revisión por Discrepancia*.
2. **RN-COM-02:** Una compra a crédito aprobada genera inmediatamente la obligación financiera equivalente en el módulo de Cuentas por Pagar (CxP) asignando la fecha de vencimiento según los días plazo del proveedor.

---

## 5. Módulo de Ventas

### 5.1 Requerimientos Funcionales
* **Cotizaciones:** Emisión de ofertas comerciales con vigencia fija, convertibles automáticamente a Orden de Venta.
* **Órdenes de Venta (Pedidos):**
  * Captura de pedido comercial con reservación de inventario (si aplica).
  * Verificación de viabilidad crediticia del cliente antes de confirmar.
  * Estados del pedido: *Borrador, En Aprobación, Confirmado, En Despacho, Facturado, Anulado*.
* **Facturación Fiscal y DTEs:**
  * Emisión de Factura de Consumidor Final, Comprobante de Crédito Fiscal (CCF), Notas de Crédito y Débito.
  * Gestión de modalidades: *Al Contado* y *A Crédito*.
  * Control de rangos, series y correlativos autorizados.
* **Listas de Precios y Descuentos:**
  * Selección automática de precio según la categoría del cliente.
  * Control de márgenes mínimos y tope máximo de descuento por usuario.

### 5.2 Requerimientos Técnicos
* **Disponibilidad:** Motor de consulta optimizado con índices compuestos en tablas de facturación y detalle.
* **Inmutabilidad Fiscal:** Un comprobante emitido no puede ser eliminado de la base de datos; cualquier ajuste contable debe realizarse mediante Nota de Crédito o Anulación Formal.

### 5.3 Reglas de Negocio
1. **RN-VEN-01:** Si la suma del saldo actual en CxC más el monto de la nueva orden de venta excede el *Límite de Crédito* del cliente, el pedido requerirá la aprobación expresa del rol *Gerente de Créditos*.
2. **RN-VEN-02:** Las ventas declaradas a crédito generarán de forma automática un registro de saldo pendiente en el módulo de Cuentas por Cobrar (CxC).

---

## 6. Diseño de Base de Datos y Modelo Entidad-Relación

El siguiente diagrama en sintaxis Mermaid especifica la estructura relacional base entre los cuatro módulos:

```mermaid
erDiagram
    CLIENTE ||--o{ CLIENTE_DIRECCION : posee
    CLIENTE ||--o{ CLIENTE_CONTACTO : posee
    CLIENTE ||--o{ VENTA_COTIZACION : solicita
    CLIENTE ||--o{ VENTA_FACTURA : recibe

    PROVEEDOR ||--o{ PROVEEDOR_CUENTA_BANCO : posee
    PROVEEDOR ||--o{ PROVEEDOR_CONTACTO : posee
    PROVEEDOR ||--o{ COMPRA_ORDEN : emite_a
    PROVEEDOR ||--o{ COMPRA_FACTURA : recibe_de

    COMPRA_ORDEN ||--o{ COMPRA_ORDEN_DETALLE : contiene
    COMPRA_ORDEN ||--o| COMPRA_FACTURA : genera
    COMPRA_FACTURA ||--o{ COMPRA_FACTURA_DETALLE : contiene

    VENTA_COTIZACION ||--o| VENTA_ORDEN : convierte_en
    VENTA_ORDEN ||--o{ VENTA_ORDEN_DETALLE : contiene
    VENTA_ORDEN ||--o| VENTA_FACTURA : facturado_como
    VENTA_FACTURA ||--o{ VENTA_FACTURA_DETALLE : contiene

    CLIENTE {
        uuid id PK
        string razon_social
        string nit_nrc
        string tipo_persona
        decimal limite_credito
        int dias_plazo
        string estado
    }

    PROVEEDOR {
        uuid id PK
        string razon_social
        string nit_nrc
        string tipo_persona
        int dias_plazo
        string estado
    }

    COMPRA_ORDEN {
        uuid id PK
        uuid proveedor_id FK
        string numero_orden
        date fecha_emision
        decimal total
        string estado
    }

    COMPRA_FACTURA {
        uuid id PK
        uuid proveedor_id FK
        uuid compra_orden_id FK
        string numero_factura_proveedor
        date fecha_emision
        date fecha_vencimiento
        decimal subtotal
        decimal impuestos
        decimal total
        string tipo_pago
    }

    VENTA_COTIZACION {
        uuid id PK
        uuid cliente_id FK
        string numero_cotizacion
        date fecha_emision
        date fecha_vencimiento
        decimal total
    }

    VENTA_ORDEN {
        uuid id PK
        uuid cliente_id FK
        uuid cotizacion_id FK
        string numero_orden
        date fecha_emision
        string estado
    }

    VENTA_FACTURA {
        uuid id PK
        uuid cliente_id FK
        uuid venta_orden_id FK
        string correlativo_fiscal
        date fecha_emision
        date fecha_vencimiento
        string tipo_pago
        decimal subtotal
        decimal impuesto
        decimal total
        string estado
    }
```

---

## 7. Matriz de Integración y Reglas Cruzadas

| Módulo Origen | Módulo Destino | Entidad / Flujo de Datos | Objetivo de Integración | Regla Asociada |
| :--- | :--- | :--- | :--- | :--- |
| **Clientes** | **Ventas** | `ID_Cliente`, `Limite_Credito`, `Dias_Plazo` | Cargar información tributaria, validar disponible de crédito y asignar listas de precio. | **RN-CLI-01 / RN-VEN-01** |
| **Proveedores** | **Compras** | `ID_Proveedor`, `Dias_Plazo` | Seleccionar acreedor autorizado y establecer términos de pago predeterminados. | **RN-PROV-01** |
| **Compras** | **Cuentas por Pagar (CxP)** | `Factura_Compra` (Tipo Crédito) | Transmitir la cuenta por pagar resultante para calendarización de pagos y Tesorería. | **RN-COM-02** |
| **Ventas** | **Cuentas por Cobrar (CxC)** | `Factura_Venta` (Tipo Crédito) | Registrar el título de cobro pendiente para control de antigüedad de saldos y mora. | **RN-VEN-02** |
| **Administración** | **Todos** | `Impuestos`, `Monedas`, `Roles_RBAC` | Proveer la parametrización fiscal global y restringir permisos por perfil de usuario. | Configuración Global |