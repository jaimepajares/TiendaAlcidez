CREATE TABLE "compra_requisicion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fecha" date NOT NULL,
	"estado" "estado_documento" DEFAULT 'borrador' NOT NULL,
	"observaciones" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "compra_requisicion_detalle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requisicion_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"cantidad" numeric(14, 4) NOT NULL,
	"observaciones" text,
	CONSTRAINT "compra_requisicion_detalle_cantidad_chk" CHECK ("compra_requisicion_detalle"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "compra_requisicion_detalle" ADD CONSTRAINT "compra_requisicion_detalle_requisicion_id_compra_requisicion_id_fk" FOREIGN KEY ("requisicion_id") REFERENCES "public"."compra_requisicion"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_requisicion_detalle" ADD CONSTRAINT "compra_requisicion_detalle_item_id_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."item"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "compra_requisicion_estado_idx" ON "compra_requisicion" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "compra_requisicion_fecha_idx" ON "compra_requisicion" USING btree ("fecha");--> statement-breakpoint
CREATE INDEX "compra_requisicion_detalle_req_idx" ON "compra_requisicion_detalle" USING btree ("requisicion_id");