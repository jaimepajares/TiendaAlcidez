CREATE TABLE "compra_orden" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proveedor_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"fecha_entrega_esperada" date,
	"moneda_codigo" varchar(3) NOT NULL,
	"estado" "estado_documento" DEFAULT 'borrador' NOT NULL,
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
CREATE TABLE "compra_orden_detalle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"orden_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"precio_unitario" numeric(14, 4) NOT NULL,
	"descuento" numeric(14, 2) DEFAULT '0' NOT NULL,
	"impuesto_id" uuid,
	"subtotal" numeric(14, 2) NOT NULL,
	CONSTRAINT "compra_orden_detalle_cantidad_chk" CHECK ("compra_orden_detalle"."cantidad" > 0),
	CONSTRAINT "compra_orden_detalle_precio_chk" CHECK ("compra_orden_detalle"."precio_unitario" >= 0),
	CONSTRAINT "compra_orden_detalle_descuento_chk" CHECK ("compra_orden_detalle"."descuento" >= 0)
);
--> statement-breakpoint
ALTER TABLE "compra_orden" ADD CONSTRAINT "compra_orden_proveedor_id_proveedor_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedor"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_orden" ADD CONSTRAINT "compra_orden_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_orden_detalle" ADD CONSTRAINT "compra_orden_detalle_orden_id_compra_orden_id_fk" FOREIGN KEY ("orden_id") REFERENCES "public"."compra_orden"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_orden_detalle" ADD CONSTRAINT "compra_orden_detalle_item_id_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."item"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_orden_detalle" ADD CONSTRAINT "compra_orden_detalle_impuesto_id_impuesto_id_fk" FOREIGN KEY ("impuesto_id") REFERENCES "public"."impuesto"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "compra_orden_proveedor_idx" ON "compra_orden" USING btree ("proveedor_id");--> statement-breakpoint
CREATE INDEX "compra_orden_estado_idx" ON "compra_orden" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "compra_orden_fecha_idx" ON "compra_orden" USING btree ("fecha");--> statement-breakpoint
CREATE INDEX "compra_orden_detalle_orden_idx" ON "compra_orden_detalle" USING btree ("orden_id");