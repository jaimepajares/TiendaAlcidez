CREATE TABLE "compra_recepcion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"orden_id" uuid NOT NULL,
	"fecha" date NOT NULL,
	"observaciones" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "compra_recepcion_detalle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recepcion_id" uuid NOT NULL,
	"orden_detalle_id" uuid NOT NULL,
	"cantidad_recibida" numeric(14, 4) NOT NULL,
	CONSTRAINT "compra_recepcion_detalle_cantidad_chk" CHECK ("compra_recepcion_detalle"."cantidad_recibida" > 0)
);
--> statement-breakpoint
ALTER TABLE "compra_recepcion" ADD CONSTRAINT "compra_recepcion_orden_id_compra_orden_id_fk" FOREIGN KEY ("orden_id") REFERENCES "public"."compra_orden"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_recepcion_detalle" ADD CONSTRAINT "compra_recepcion_detalle_recepcion_id_compra_recepcion_id_fk" FOREIGN KEY ("recepcion_id") REFERENCES "public"."compra_recepcion"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "compra_recepcion_detalle" ADD CONSTRAINT "compra_recepcion_detalle_orden_detalle_id_compra_orden_detalle_id_fk" FOREIGN KEY ("orden_detalle_id") REFERENCES "public"."compra_orden_detalle"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "compra_recepcion_orden_idx" ON "compra_recepcion" USING btree ("orden_id");--> statement-breakpoint
CREATE INDEX "compra_recepcion_fecha_idx" ON "compra_recepcion" USING btree ("fecha");--> statement-breakpoint
CREATE INDEX "compra_recepcion_detalle_recepcion_idx" ON "compra_recepcion_detalle" USING btree ("recepcion_id");--> statement-breakpoint
CREATE INDEX "compra_recepcion_detalle_orden_detalle_idx" ON "compra_recepcion_detalle" USING btree ("orden_detalle_id");