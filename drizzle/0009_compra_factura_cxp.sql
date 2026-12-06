CREATE TABLE "compra_factura" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proveedor_id" uuid NOT NULL,
	"numero_factura_proveedor" varchar(50) NOT NULL,
	"fecha_emision" date NOT NULL,
	"fecha_vencimiento" date,
	"moneda_codigo" varchar(3) NOT NULL,
	"estado" "estado_documento" DEFAULT 'borrador' NOT NULL,
	"observaciones" text,
	"subtotal" numeric(14, 2) DEFAULT '0' NOT NULL,
	"impuesto_total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "compra_factura_proveedor_numero_uq" UNIQUE("proveedor_id","numero_factura_proveedor")
);
--> statement-breakpoint
CREATE TABLE "compra_factura_detalle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"factura_id" uuid NOT NULL,
	"orden_detalle_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"precio_unitario" numeric(14, 4) NOT NULL,
	"descuento" numeric(14, 2) DEFAULT '0' NOT NULL,
	"impuesto_id" uuid,
	"subtotal" numeric(14, 2) NOT NULL,
	CONSTRAINT "compra_factura_detalle_cantidad_chk" CHECK ("compra_factura_detalle"."cantidad" > 0),
	CONSTRAINT "compra_factura_detalle_precio_chk" CHECK ("compra_factura_detalle"."precio_unitario" >= 0),
	CONSTRAINT "compra_factura_detalle_descuento_chk" CHECK ("compra_factura_detalle"."descuento" >= 0)
);
--> statement-breakpoint
CREATE TABLE "compra_factura_orden" (
	"factura_id" uuid NOT NULL,
	"orden_id" uuid NOT NULL,
	CONSTRAINT "compra_factura_orden_factura_id_orden_id_pk" PRIMARY KEY("factura_id","orden_id")
);
--> statement-breakpoint
CREATE TABLE "cxp_documento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proveedor_id" uuid NOT NULL,
	"factura_id" uuid NOT NULL,
	"fecha_emision" date NOT NULL,
	"fecha_vencimiento" date NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
	"monto_total" numeric(14, 2) NOT NULL,
	"saldo_pendiente" numeric(14, 2) NOT NULL,
	"estado" varchar(20) DEFAULT 'pendiente' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "cxp_documento_factura_uq" UNIQUE("factura_id")
);
--> statement-breakpoint
ALTER TABLE "compra_factura" ADD CONSTRAINT "compra_factura_proveedor_id_proveedor_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedor"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_factura" ADD CONSTRAINT "compra_factura_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_factura_detalle" ADD CONSTRAINT "compra_factura_detalle_factura_id_compra_factura_id_fk" FOREIGN KEY ("factura_id") REFERENCES "public"."compra_factura"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_factura_detalle" ADD CONSTRAINT "compra_factura_detalle_orden_detalle_id_compra_orden_detalle_id_fk" FOREIGN KEY ("orden_detalle_id") REFERENCES "public"."compra_orden_detalle"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_factura_detalle" ADD CONSTRAINT "compra_factura_detalle_item_id_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."item"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_factura_detalle" ADD CONSTRAINT "compra_factura_detalle_impuesto_id_impuesto_id_fk" FOREIGN KEY ("impuesto_id") REFERENCES "public"."impuesto"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_factura_orden" ADD CONSTRAINT "compra_factura_orden_factura_id_compra_factura_id_fk" FOREIGN KEY ("factura_id") REFERENCES "public"."compra_factura"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_factura_orden" ADD CONSTRAINT "compra_factura_orden_orden_id_compra_orden_id_fk" FOREIGN KEY ("orden_id") REFERENCES "public"."compra_orden"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxp_documento" ADD CONSTRAINT "cxp_documento_proveedor_id_proveedor_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedor"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxp_documento" ADD CONSTRAINT "cxp_documento_factura_id_compra_factura_id_fk" FOREIGN KEY ("factura_id") REFERENCES "public"."compra_factura"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxp_documento" ADD CONSTRAINT "cxp_documento_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "compra_factura_proveedor_idx" ON "compra_factura" USING btree ("proveedor_id");--> statement-breakpoint
CREATE INDEX "compra_factura_estado_idx" ON "compra_factura" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "compra_factura_detalle_factura_idx" ON "compra_factura_detalle" USING btree ("factura_id");--> statement-breakpoint
CREATE INDEX "compra_factura_detalle_orden_detalle_idx" ON "compra_factura_detalle" USING btree ("orden_detalle_id");--> statement-breakpoint
CREATE INDEX "compra_factura_orden_orden_idx" ON "compra_factura_orden" USING btree ("orden_id");--> statement-breakpoint
CREATE INDEX "cxp_documento_proveedor_idx" ON "cxp_documento" USING btree ("proveedor_id");--> statement-breakpoint
CREATE INDEX "cxp_documento_estado_idx" ON "cxp_documento" USING btree ("estado");