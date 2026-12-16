CREATE TABLE "cxc_documento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"factura_id" uuid,
	"fecha_emision" date NOT NULL,
	"fecha_vencimiento" date NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
	"monto_total" numeric(14, 2) NOT NULL,
	"saldo_pendiente" numeric(14, 2) NOT NULL,
	"estado" varchar(20) DEFAULT 'pendiente' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "venta_orden" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cotizacion_id" uuid,
	"fecha" date NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
	"tipo_pago" "tipo_pago" DEFAULT 'contado' NOT NULL,
	"estado" varchar(30) DEFAULT 'borrador' NOT NULL,
	"observaciones" text,
	"subtotal" numeric(14, 2) DEFAULT '0' NOT NULL,
	"impuesto_total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "venta_orden_detalle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"orden_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"precio_unitario" numeric(14, 4) NOT NULL,
	"descuento" numeric(14, 2) DEFAULT '0' NOT NULL,
	"impuesto_id" uuid,
	"subtotal" numeric(14, 2) NOT NULL,
	CONSTRAINT "venta_orden_detalle_cantidad_chk" CHECK ("venta_orden_detalle"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "cxc_documento" ADD CONSTRAINT "cxc_documento_cliente_id_cliente_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."cliente"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxc_documento" ADD CONSTRAINT "cxc_documento_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_orden" ADD CONSTRAINT "venta_orden_cliente_id_cliente_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."cliente"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_orden" ADD CONSTRAINT "venta_orden_cotizacion_id_venta_cotizacion_id_fk" FOREIGN KEY ("cotizacion_id") REFERENCES "public"."venta_cotizacion"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_orden" ADD CONSTRAINT "venta_orden_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_orden_detalle" ADD CONSTRAINT "venta_orden_detalle_orden_id_venta_orden_id_fk" FOREIGN KEY ("orden_id") REFERENCES "public"."venta_orden"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_orden_detalle" ADD CONSTRAINT "venta_orden_detalle_item_id_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."item"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_orden_detalle" ADD CONSTRAINT "venta_orden_detalle_impuesto_id_impuesto_id_fk" FOREIGN KEY ("impuesto_id") REFERENCES "public"."impuesto"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "cxc_documento_cliente_idx" ON "cxc_documento" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "cxc_documento_estado_idx" ON "cxc_documento" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "venta_orden_cliente_idx" ON "venta_orden" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "venta_orden_estado_idx" ON "venta_orden" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "venta_orden_detalle_orden_idx" ON "venta_orden_detalle" USING btree ("orden_id");