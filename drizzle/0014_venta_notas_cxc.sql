ALTER TYPE "public"."tipo_dte_venta" ADD VALUE 'nota_credito';--> statement-breakpoint
ALTER TYPE "public"."tipo_dte_venta" ADD VALUE 'nota_debito';--> statement-breakpoint
CREATE TABLE "venta_nota_credito" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"factura_id" uuid NOT NULL,
	"serie_id" uuid NOT NULL,
	"numero_correlativo" integer NOT NULL,
	"numero_control" varchar(50) NOT NULL,
	"fecha_emision" date NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
	"estado" varchar(20) DEFAULT 'emitida' NOT NULL,
	"motivo" text,
	"subtotal" numeric(14, 2) DEFAULT '0' NOT NULL,
	"impuesto_total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "venta_nota_credito_serie_correlativo_uq" UNIQUE("serie_id","numero_correlativo")
);
--> statement-breakpoint
CREATE TABLE "venta_nota_credito_detalle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nota_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"precio_unitario" numeric(14, 4) NOT NULL,
	"descuento" numeric(14, 2) DEFAULT '0' NOT NULL,
	"subtotal" numeric(14, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "venta_nota_debito" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"factura_id" uuid NOT NULL,
	"serie_id" uuid NOT NULL,
	"numero_correlativo" integer NOT NULL,
	"numero_control" varchar(50) NOT NULL,
	"fecha_emision" date NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
	"estado" varchar(20) DEFAULT 'emitida' NOT NULL,
	"motivo" text,
	"subtotal" numeric(14, 2) DEFAULT '0' NOT NULL,
	"impuesto_total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "venta_nota_debito_serie_correlativo_uq" UNIQUE("serie_id","numero_correlativo")
);
--> statement-breakpoint
CREATE TABLE "venta_nota_debito_detalle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nota_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"precio_unitario" numeric(14, 4) NOT NULL,
	"descuento" numeric(14, 2) DEFAULT '0' NOT NULL,
	"subtotal" numeric(14, 2) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "venta_nota_credito" ADD CONSTRAINT "venta_nota_credito_cliente_id_cliente_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."cliente"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_credito" ADD CONSTRAINT "venta_nota_credito_factura_id_venta_factura_id_fk" FOREIGN KEY ("factura_id") REFERENCES "public"."venta_factura"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_credito" ADD CONSTRAINT "venta_nota_credito_serie_id_venta_serie_id_fk" FOREIGN KEY ("serie_id") REFERENCES "public"."venta_serie"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_credito" ADD CONSTRAINT "venta_nota_credito_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_credito_detalle" ADD CONSTRAINT "venta_nota_credito_detalle_nota_id_venta_nota_credito_id_fk" FOREIGN KEY ("nota_id") REFERENCES "public"."venta_nota_credito"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_credito_detalle" ADD CONSTRAINT "venta_nota_credito_detalle_item_id_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."item"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_debito" ADD CONSTRAINT "venta_nota_debito_cliente_id_cliente_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."cliente"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_debito" ADD CONSTRAINT "venta_nota_debito_factura_id_venta_factura_id_fk" FOREIGN KEY ("factura_id") REFERENCES "public"."venta_factura"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_debito" ADD CONSTRAINT "venta_nota_debito_serie_id_venta_serie_id_fk" FOREIGN KEY ("serie_id") REFERENCES "public"."venta_serie"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_debito" ADD CONSTRAINT "venta_nota_debito_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_debito_detalle" ADD CONSTRAINT "venta_nota_debito_detalle_nota_id_venta_nota_debito_id_fk" FOREIGN KEY ("nota_id") REFERENCES "public"."venta_nota_debito"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "venta_nota_debito_detalle" ADD CONSTRAINT "venta_nota_debito_detalle_item_id_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."item"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "venta_nota_credito_factura_idx" ON "venta_nota_credito" USING btree ("factura_id");--> statement-breakpoint
CREATE INDEX "venta_nota_credito_detalle_nota_idx" ON "venta_nota_credito_detalle" USING btree ("nota_id");--> statement-breakpoint
CREATE INDEX "venta_nota_debito_factura_idx" ON "venta_nota_debito" USING btree ("factura_id");--> statement-breakpoint
CREATE INDEX "venta_nota_debito_detalle_nota_idx" ON "venta_nota_debito_detalle" USING btree ("nota_id");