CREATE TABLE "cxc_cobro" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"referencia" varchar(100),
	"observaciones" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "cxc_cobro_aplicacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cobro_id" uuid NOT NULL,
	"cxc_documento_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cxp_pago" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proveedor_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"medio_pago" varchar(30) DEFAULT 'efectivo' NOT NULL,
	"cuenta_bancaria_id" uuid,
	"referencia" varchar(100),
	"observaciones" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "cxp_pago_aplicacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pago_id" uuid NOT NULL,
	"cxp_documento_id" uuid NOT NULL,
	"monto" numeric(14, 2) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cxc_cobro" ADD CONSTRAINT "cxc_cobro_cliente_id_cliente_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."cliente"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxc_cobro" ADD CONSTRAINT "cxc_cobro_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxc_cobro_aplicacion" ADD CONSTRAINT "cxc_cobro_aplicacion_cobro_id_cxc_cobro_id_fk" FOREIGN KEY ("cobro_id") REFERENCES "public"."cxc_cobro"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxc_cobro_aplicacion" ADD CONSTRAINT "cxc_cobro_aplicacion_cxc_documento_id_cxc_documento_id_fk" FOREIGN KEY ("cxc_documento_id") REFERENCES "public"."cxc_documento"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxp_pago" ADD CONSTRAINT "cxp_pago_proveedor_id_proveedor_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedor"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxp_pago" ADD CONSTRAINT "cxp_pago_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxp_pago" ADD CONSTRAINT "cxp_pago_cuenta_bancaria_id_proveedor_cuenta_banco_id_fk" FOREIGN KEY ("cuenta_bancaria_id") REFERENCES "public"."proveedor_cuenta_banco"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxp_pago_aplicacion" ADD CONSTRAINT "cxp_pago_aplicacion_pago_id_cxp_pago_id_fk" FOREIGN KEY ("pago_id") REFERENCES "public"."cxp_pago"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cxp_pago_aplicacion" ADD CONSTRAINT "cxp_pago_aplicacion_cxp_documento_id_cxp_documento_id_fk" FOREIGN KEY ("cxp_documento_id") REFERENCES "public"."cxp_documento"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "cxc_cobro_cliente_idx" ON "cxc_cobro" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "cxc_cobro_aplicacion_cobro_idx" ON "cxc_cobro_aplicacion" USING btree ("cobro_id");--> statement-breakpoint
CREATE INDEX "cxc_cobro_aplicacion_doc_idx" ON "cxc_cobro_aplicacion" USING btree ("cxc_documento_id");--> statement-breakpoint
CREATE INDEX "cxp_pago_proveedor_idx" ON "cxp_pago" USING btree ("proveedor_id");--> statement-breakpoint
CREATE INDEX "cxp_pago_aplicacion_pago_idx" ON "cxp_pago_aplicacion" USING btree ("pago_id");--> statement-breakpoint
CREATE INDEX "cxp_pago_aplicacion_doc_idx" ON "cxp_pago_aplicacion" USING btree ("cxp_documento_id");