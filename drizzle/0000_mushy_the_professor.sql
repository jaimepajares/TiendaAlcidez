CREATE TYPE "public"."estado_cliente" AS ENUM('activo', 'suspendido', 'bloqueado_mora', 'bloqueado_exceso_credito');--> statement-breakpoint
CREATE TYPE "public"."estado_documento" AS ENUM('borrador', 'pendiente_aprobacion', 'aprobado', 'enviado', 'parcial', 'completado', 'anulado', 'revision_discrepancia');--> statement-breakpoint
CREATE TYPE "public"."estado_proveedor" AS ENUM('activo', 'inactivo', 'bloqueado');--> statement-breakpoint
CREATE TYPE "public"."estado_transmision_dte" AS ENUM('pendiente', 'enviado', 'aceptado', 'rechazado', 'contingencia');--> statement-breakpoint
CREATE TYPE "public"."tipo_contacto" AS ENUM('compras', 'pagos', 'logistica', 'ventas', 'facturacion', 'soporte', 'general');--> statement-breakpoint
CREATE TYPE "public"."tipo_cuenta_banco" AS ENUM('ahorro', 'corriente');--> statement-breakpoint
CREATE TYPE "public"."tipo_direccion" AS ENUM('fiscal', 'envio', 'sucursal', 'recoleccion');--> statement-breakpoint
CREATE TYPE "public"."tipo_impuesto" AS ENUM('iva', 'retencion_renta', 'retencion_iva', 'percepcion', 'otro');--> statement-breakpoint
CREATE TYPE "public"."tipo_pago" AS ENUM('contado', 'credito');--> statement-breakpoint
CREATE TYPE "public"."tipo_persona" AS ENUM('natural', 'juridica');--> statement-breakpoint
CREATE TABLE "banco" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(150) NOT NULL,
	"codigo" varchar(20),
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "banco_nombre_uq" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "categoria_cliente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"lista_precio_id" uuid NOT NULL,
	"descuento_max_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "categoria_cliente_nombre_uq" UNIQUE("nombre"),
	CONSTRAINT "categoria_cliente_descuento_pct_chk" CHECK ("categoria_cliente"."descuento_max_pct" >= 0 and "categoria_cliente"."descuento_max_pct" <= 100)
);
--> statement-breakpoint
CREATE TABLE "categoria_proveedor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "categoria_proveedor_nombre_uq" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "departamento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pais_codigo" varchar(2) NOT NULL,
	"codigo" varchar(10) NOT NULL,
	"nombre" varchar(100) NOT NULL,
	CONSTRAINT "departamento_pais_codigo_uq" UNIQUE("pais_codigo","codigo")
);
--> statement-breakpoint
CREATE TABLE "impuesto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo" varchar(20) NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"tipo" "tipo_impuesto" NOT NULL,
	"tasa" numeric(7, 5) NOT NULL,
	"incluido_en_precio" boolean DEFAULT false NOT NULL,
	"vigente_desde" date NOT NULL,
	"vigente_hasta" date,
	CONSTRAINT "impuesto_codigo_uq" UNIQUE("codigo"),
	CONSTRAINT "impuesto_tasa_chk" CHECK ("impuesto"."tasa" >= 0),
	CONSTRAINT "impuesto_vigencia_chk" CHECK ("impuesto"."vigente_hasta" is null or "impuesto"."vigente_hasta" >= "impuesto"."vigente_desde")
);
--> statement-breakpoint
CREATE TABLE "lista_precio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
	"es_default" boolean DEFAULT false NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "lista_precio_nombre_uq" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "moneda" (
	"codigo" varchar(3) PRIMARY KEY NOT NULL,
	"nombre" varchar(50) NOT NULL,
	"simbolo" varchar(10) NOT NULL,
	"decimales" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "municipio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"departamento_id" uuid NOT NULL,
	"codigo" varchar(10) NOT NULL,
	"nombre" varchar(150) NOT NULL,
	CONSTRAINT "municipio_departamento_codigo_uq" UNIQUE("departamento_id","codigo")
);
--> statement-breakpoint
CREATE TABLE "pais" (
	"codigo" varchar(2) PRIMARY KEY NOT NULL,
	"nombre" varchar(100) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "zona" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"descripcion" text,
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "zona_nombre_uq" UNIQUE("nombre")
);
--> statement-breakpoint
ALTER TABLE "categoria_cliente" ADD CONSTRAINT "categoria_cliente_lista_precio_id_lista_precio_id_fk" FOREIGN KEY ("lista_precio_id") REFERENCES "public"."lista_precio"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "departamento" ADD CONSTRAINT "departamento_pais_codigo_pais_codigo_fk" FOREIGN KEY ("pais_codigo") REFERENCES "public"."pais"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "lista_precio" ADD CONSTRAINT "lista_precio_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "municipio" ADD CONSTRAINT "municipio_departamento_id_departamento_id_fk" FOREIGN KEY ("departamento_id") REFERENCES "public"."departamento"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "banco_codigo_uq" ON "banco" USING btree ("codigo") WHERE "banco"."codigo" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "lista_precio_es_default_uq" ON "lista_precio" USING btree ("es_default") WHERE "lista_precio"."es_default" = true;