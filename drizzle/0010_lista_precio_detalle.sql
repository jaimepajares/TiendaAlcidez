CREATE TABLE "lista_precio_detalle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lista_precio_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"precio_unitario" numeric(14, 4) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "lista_precio_detalle_lista_item_uq" UNIQUE("lista_precio_id","item_id"),
	CONSTRAINT "lista_precio_detalle_precio_chk" CHECK ("lista_precio_detalle"."precio_unitario" >= 0)
);
--> statement-breakpoint
ALTER TABLE "lista_precio_detalle" ADD CONSTRAINT "lista_precio_detalle_lista_precio_id_lista_precio_id_fk" FOREIGN KEY ("lista_precio_id") REFERENCES "public"."lista_precio"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "lista_precio_detalle" ADD CONSTRAINT "lista_precio_detalle_item_id_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."item"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "lista_precio_detalle_lista_idx" ON "lista_precio_detalle" USING btree ("lista_precio_id");