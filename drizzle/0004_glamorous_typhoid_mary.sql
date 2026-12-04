CREATE TABLE "proveedor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo_persona" "tipo_persona" NOT NULL,
	"razon_social" varchar(200),
	"nombres" varchar(150),
	"apellidos" varchar(150),
	"nit" varchar(20),
	"nrc" varchar(20),
	"es_agente_retencion" boolean DEFAULT false NOT NULL,
	"es_agente_percepcion" boolean DEFAULT false NOT NULL,
	"categoria_proveedor_id" uuid,
	"tipo_pago_preferido" "tipo_pago" DEFAULT 'contado' NOT NULL,
	"dias_plazo" integer DEFAULT 0 NOT NULL,
	"moneda_codigo" varchar(3) NOT NULL,
	"estado" "estado_proveedor" DEFAULT 'activo' NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "proveedor_persona_chk" CHECK (("proveedor"."tipo_persona" = 'juridica' and "proveedor"."razon_social" is not null and btrim("proveedor"."razon_social") <> '')
        or ("proveedor"."tipo_persona" = 'natural' and "proveedor"."nombres" is not null and btrim("proveedor"."nombres") <> '' and "proveedor"."apellidos" is not null and btrim("proveedor"."apellidos") <> '')),
	CONSTRAINT "proveedor_dias_plazo_chk" CHECK ("proveedor"."dias_plazo" >= 0)
);
--> statement-breakpoint
CREATE TABLE "proveedor_contacto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proveedor_id" uuid NOT NULL,
	"tipo_contacto" "tipo_contacto" NOT NULL,
	"nombre" varchar(150) NOT NULL,
	"cargo" varchar(100),
	"telefono" varchar(30),
	"email" varchar(320),
	"es_principal" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "proveedor_contacto_nombre_chk" CHECK (btrim("proveedor_contacto"."nombre") <> '')
);
--> statement-breakpoint
CREATE TABLE "proveedor_cuenta_banco" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proveedor_id" uuid NOT NULL,
	"banco_id" uuid NOT NULL,
	"tipo_cuenta" "tipo_cuenta_banco" NOT NULL,
	"numero_cuenta" varchar(255) NOT NULL,
	"titular" varchar(200) NOT NULL,
	"swift_iban" varchar(34),
	"moneda_codigo" varchar(3) NOT NULL,
	"homologada" boolean DEFAULT false NOT NULL,
	"es_principal" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "proveedor_cuenta_banco_uq" UNIQUE("proveedor_id","numero_cuenta","banco_id"),
	CONSTRAINT "proveedor_cuenta_banco_numero_chk" CHECK (btrim("proveedor_cuenta_banco"."numero_cuenta") <> ''),
	CONSTRAINT "proveedor_cuenta_banco_titular_chk" CHECK (btrim("proveedor_cuenta_banco"."titular") <> '')
);
--> statement-breakpoint
CREATE TABLE "proveedor_direccion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proveedor_id" uuid NOT NULL,
	"tipo_direccion" "tipo_direccion" NOT NULL,
	"linea1" varchar(200) NOT NULL,
	"linea2" varchar(200),
	"municipio_id" uuid,
	"codigo_postal" varchar(20),
	"referencia" text,
	"es_principal" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "proveedor_direccion_linea1_chk" CHECK (btrim("proveedor_direccion"."linea1") <> '')
);
--> statement-breakpoint
ALTER TABLE "proveedor" ADD CONSTRAINT "proveedor_categoria_proveedor_id_categoria_proveedor_id_fk" FOREIGN KEY ("categoria_proveedor_id") REFERENCES "public"."categoria_proveedor"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "proveedor" ADD CONSTRAINT "proveedor_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "proveedor_contacto" ADD CONSTRAINT "proveedor_contacto_proveedor_id_proveedor_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "proveedor_cuenta_banco" ADD CONSTRAINT "proveedor_cuenta_banco_proveedor_id_proveedor_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "proveedor_cuenta_banco" ADD CONSTRAINT "proveedor_cuenta_banco_banco_id_banco_id_fk" FOREIGN KEY ("banco_id") REFERENCES "public"."banco"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "proveedor_cuenta_banco" ADD CONSTRAINT "proveedor_cuenta_banco_moneda_codigo_moneda_codigo_fk" FOREIGN KEY ("moneda_codigo") REFERENCES "public"."moneda"("codigo") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "proveedor_direccion" ADD CONSTRAINT "proveedor_direccion_proveedor_id_proveedor_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "proveedor_direccion" ADD CONSTRAINT "proveedor_direccion_municipio_id_municipio_id_fk" FOREIGN KEY ("municipio_id") REFERENCES "public"."municipio"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "proveedor_nit_uq" ON "proveedor" USING btree ("nit") WHERE "proveedor"."nit" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "proveedor_nrc_uq" ON "proveedor" USING btree ("nrc") WHERE "proveedor"."nrc" is not null;--> statement-breakpoint
CREATE INDEX "proveedor_contacto_proveedor_idx" ON "proveedor_contacto" USING btree ("proveedor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "proveedor_contacto_principal_uq" ON "proveedor_contacto" USING btree ("proveedor_id") WHERE "proveedor_contacto"."es_principal" = true;--> statement-breakpoint
CREATE INDEX "proveedor_cuenta_banco_proveedor_idx" ON "proveedor_cuenta_banco" USING btree ("proveedor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "proveedor_cuenta_banco_principal_uq" ON "proveedor_cuenta_banco" USING btree ("proveedor_id") WHERE "proveedor_cuenta_banco"."es_principal" = true;--> statement-breakpoint
CREATE INDEX "proveedor_direccion_proveedor_idx" ON "proveedor_direccion" USING btree ("proveedor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "proveedor_direccion_principal_uq" ON "proveedor_direccion" USING btree ("proveedor_id") WHERE "proveedor_direccion"."es_principal" = true;