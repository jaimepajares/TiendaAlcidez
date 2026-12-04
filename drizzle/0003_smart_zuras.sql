CREATE TABLE "cliente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo_persona" "tipo_persona" NOT NULL,
	"razon_social" varchar(200),
	"nombres" varchar(150),
	"apellidos" varchar(150),
	"nombre_comercial" varchar(200),
	"nit" varchar(20),
	"nrc" varchar(20),
	"dui" varchar(20),
	"pasaporte" varchar(20),
	"es_contribuyente_iva" boolean DEFAULT false NOT NULL,
	"es_agente_retencion" boolean DEFAULT false NOT NULL,
	"es_agente_percepcion" boolean DEFAULT false NOT NULL,
	"categoria_cliente_id" uuid,
	"zona_id" uuid,
	"lista_precio_id" uuid,
	"limite_credito" numeric(14, 2) DEFAULT '0' NOT NULL,
	"dias_plazo" integer DEFAULT 0 NOT NULL,
	"estado" "estado_cliente" DEFAULT 'activo' NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "cliente_persona_chk" CHECK (("cliente"."tipo_persona" = 'juridica' and "cliente"."razon_social" is not null and btrim("cliente"."razon_social") <> '')
        or ("cliente"."tipo_persona" = 'natural' and "cliente"."nombres" is not null and btrim("cliente"."nombres") <> '' and "cliente"."apellidos" is not null and btrim("cliente"."apellidos") <> '')),
	CONSTRAINT "cliente_limite_credito_chk" CHECK ("cliente"."limite_credito" >= 0),
	CONSTRAINT "cliente_dias_plazo_chk" CHECK ("cliente"."dias_plazo" >= 0)
);
--> statement-breakpoint
ALTER TABLE "cliente" ADD CONSTRAINT "cliente_categoria_cliente_id_categoria_cliente_id_fk" FOREIGN KEY ("categoria_cliente_id") REFERENCES "public"."categoria_cliente"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cliente" ADD CONSTRAINT "cliente_zona_id_zona_id_fk" FOREIGN KEY ("zona_id") REFERENCES "public"."zona"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cliente" ADD CONSTRAINT "cliente_lista_precio_id_lista_precio_id_fk" FOREIGN KEY ("lista_precio_id") REFERENCES "public"."lista_precio"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "cliente_nit_uq" ON "cliente" USING btree ("nit") WHERE "cliente"."nit" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "cliente_nrc_uq" ON "cliente" USING btree ("nrc") WHERE "cliente"."nrc" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "cliente_dui_uq" ON "cliente" USING btree ("dui") WHERE "cliente"."dui" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "cliente_pasaporte_uq" ON "cliente" USING btree ("pasaporte") WHERE "cliente"."pasaporte" is not null;