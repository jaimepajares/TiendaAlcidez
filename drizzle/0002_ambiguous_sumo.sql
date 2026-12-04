CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid,
	"entidad" varchar(80) NOT NULL,
	"entidad_id" uuid NOT NULL,
	"accion" varchar(50) NOT NULL,
	"cambios" jsonb,
	"ip" varchar(45),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "banco" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "banco" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "banco" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "banco" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
ALTER TABLE "categoria_cliente" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "categoria_cliente" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "categoria_cliente" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "categoria_cliente" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
ALTER TABLE "categoria_proveedor" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "categoria_proveedor" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "categoria_proveedor" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "categoria_proveedor" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
ALTER TABLE "impuesto" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "impuesto" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "impuesto" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "impuesto" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
ALTER TABLE "lista_precio" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "lista_precio" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "lista_precio" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "lista_precio" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
ALTER TABLE "usuario" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "usuario" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "usuario" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "usuario" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
ALTER TABLE "zona" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "zona" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "zona" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "zona" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
CREATE INDEX "audit_log_entidad_idx" ON "audit_log" USING btree ("entidad","entidad_id");--> statement-breakpoint
CREATE INDEX "audit_log_created_at_idx" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE OR REPLACE FUNCTION audit_log_append_only() RETURNS trigger AS $$
BEGIN
	RAISE EXCEPTION 'audit_log es append-only: no se permite %', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER audit_log_no_update_delete
BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();