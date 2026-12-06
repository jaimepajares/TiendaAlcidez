CREATE TABLE "venta_cotizacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"fecha_emision" date NOT NULL,
	"fecha_vencimiento" date NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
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
CREATE TABLE "venta_cotizacion_detalle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cotizacion_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"precio_unitario" numeric(14, 4) NOT NULL,
	"descuento" numeric(14, 2) DEFAULT '0' NOT NULL,
	"impuesto_id" uuid,
	"subtotal" numeric(14, 2) NOT NULL,
	CONSTRAINT "venta_cotizacion_detalle_cantidad_chk" CHECK ("venta_cotizacion_detalle"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "venta_cotizacion" ADD CONSTRAINT "venta_cotizacion_cliente_id_cliente_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."cliente"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_cotizacion" ADD CONSTRAINT "venta_cotizacion_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_cotizacion_detalle" ADD CONSTRAINT "venta_cotizacion_detalle_cotizacion_id_venta_cotizacion_id_fk" FOREIGN KEY ("cotizacion_id") REFERENCES "public"."venta_cotizacion"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_cotizacion_detalle" ADD CONSTRAINT "venta_cotizacion_detalle_item_id_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."item"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_cotizacion_detalle" ADD CONSTRAINT "venta_cotizacion_detalle_impuesto_id_impuesto_id_fk" FOREIGN KEY ("impuesto_id") REFERENCES "public"."impuesto"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "venta_cotizacion_cliente_idx" ON "venta_cotizacion" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "venta_cotizacion_estado_idx" ON "venta_cotizacion" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "venta_cotizacion_detalle_cotizacion_idx" ON "venta_cotizacion_detalle" USING btree ("cotizacion_id");