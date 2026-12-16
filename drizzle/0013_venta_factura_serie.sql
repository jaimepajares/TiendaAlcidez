CREATE TYPE "public"."tipo_dte_venta" AS ENUM('consumidor_final', 'ccf');--> statement-breakpoint
CREATE TABLE "venta_factura" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"orden_id" uuid,
	"serie_id" uuid NOT NULL,
	"tipo_dte" "tipo_dte_venta" NOT NULL,
	"numero_correlativo" integer NOT NULL,
	"numero_control" varchar(50) NOT NULL,
	"fecha_emision" date NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
	"tipo_pago" "tipo_pago" DEFAULT 'contado' NOT NULL,
	"estado" varchar(20) DEFAULT 'emitida' NOT NULL,
	"observaciones" text,
	"subtotal" numeric(14, 2) DEFAULT '0' NOT NULL,
	"impuesto_total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "venta_factura_serie_correlativo_uq" UNIQUE("serie_id","numero_correlativo")
);
--> statement-breakpoint
CREATE TABLE "venta_factura_detalle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"factura_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"precio_unitario" numeric(14, 4) NOT NULL,
	"descuento" numeric(14, 2) DEFAULT '0' NOT NULL,
	"impuesto_id" uuid,
	"subtotal" numeric(14, 2) NOT NULL,
	CONSTRAINT "venta_factura_detalle_cantidad_chk" CHECK ("venta_factura_detalle"."cantidad" > 0)
);
--> statement-breakpoint
CREATE TABLE "venta_serie" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo_dte" "tipo_dte_venta" NOT NULL,
	"serie" varchar(20) NOT NULL,
	"correlativo_actual" integer DEFAULT 0 NOT NULL,
	"correlativo_desde" integer DEFAULT 1 NOT NULL,
	"correlativo_hasta" integer NOT NULL,
	"activa" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "venta_serie_tipo_serie_uq" UNIQUE("tipo_dte","serie"),
	CONSTRAINT "venta_serie_rango_chk" CHECK ("venta_serie"."correlativo_desde" > 0 AND "venta_serie"."correlativo_hasta" >= "venta_serie"."correlativo_desde"),
	CONSTRAINT "venta_serie_actual_chk" CHECK ("venta_serie"."correlativo_actual" >= 0 AND "venta_serie"."correlativo_actual" <= "venta_serie"."correlativo_hasta")
);
--> statement-breakpoint
ALTER TABLE "venta_factura" ADD CONSTRAINT "venta_factura_cliente_id_cliente_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."cliente"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_factura" ADD CONSTRAINT "venta_factura_orden_id_venta_orden_id_fk" FOREIGN KEY ("orden_id") REFERENCES "public"."venta_orden"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_factura" ADD CONSTRAINT "venta_factura_serie_id_venta_serie_id_fk" FOREIGN KEY ("serie_id") REFERENCES "public"."venta_serie"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_factura" ADD CONSTRAINT "venta_factura_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_factura_detalle" ADD CONSTRAINT "venta_factura_detalle_factura_id_venta_factura_id_fk" FOREIGN KEY ("factura_id") REFERENCES "public"."venta_factura"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_factura_detalle" ADD CONSTRAINT "venta_factura_detalle_item_id_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."item"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_factura_detalle" ADD CONSTRAINT "venta_factura_detalle_impuesto_id_impuesto_id_fk" FOREIGN KEY ("impuesto_id") REFERENCES "public"."impuesto"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "venta_factura_cliente_idx" ON "venta_factura" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "venta_factura_estado_idx" ON "venta_factura" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "venta_factura_detalle_factura_idx" ON "venta_factura_detalle" USING btree ("factura_id");--> statement-breakpoint
ALTER TABLE "cxc_documento" ADD CONSTRAINT "cxc_documento_factura_id_venta_factura_id_fk" FOREIGN KEY ("factura_id") REFERENCES "public"."venta_factura"("id") ON DELETE restrict ON UPDATE cascade;