CREATE TABLE "dte_transmision" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"documento_tipo" varchar(30) NOT NULL,
	"documento_id" uuid NOT NULL,
	"estado" "estado_transmision_dte" DEFAULT 'pendiente' NOT NULL,
	"intentos" integer DEFAULT 0 NOT NULL,
	"ultimo_error" text,
	"codigo_generacion" varchar(100),
	"sello_recibido" varchar(100),
	"respuesta" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE INDEX "dte_transmision_documento_idx" ON "dte_transmision" USING btree ("documento_tipo","documento_id");--> statement-breakpoint
CREATE INDEX "dte_transmision_estado_idx" ON "dte_transmision" USING btree ("estado");