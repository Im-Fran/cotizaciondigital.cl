CREATE TABLE `contacto` (
	`id` text PRIMARY KEY NOT NULL,
	`negocio_id` text NOT NULL,
	`nombre` text NOT NULL,
	`rut` text,
	`nombre_atencion` text,
	`correo` text,
	`telefono` text,
	`direccion` text,
	`correos_copia` text DEFAULT '[]' NOT NULL,
	`notas` text,
	`archivado` integer DEFAULT false NOT NULL,
	`creado_en` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`negocio_id`) REFERENCES `negocio`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `contacto_negocio_nombre` ON `contacto` (`negocio_id`,`nombre`);--> statement-breakpoint
CREATE UNIQUE INDEX `contacto_negocio_rut` ON `contacto` (`negocio_id`,`rut`);--> statement-breakpoint
CREATE TABLE `producto` (
	`id` text PRIMARY KEY NOT NULL,
	`negocio_id` text NOT NULL,
	`sku` text,
	`nombre` text NOT NULL,
	`unidad` text DEFAULT 'Por unidad' NOT NULL,
	`categoria` text,
	`precio_neto` integer NOT NULL,
	`activo` integer DEFAULT true NOT NULL,
	`creado_en` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`negocio_id`) REFERENCES `negocio`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `producto_negocio_nombre` ON `producto` (`negocio_id`,`nombre`);--> statement-breakpoint
CREATE UNIQUE INDEX `producto_negocio_sku` ON `producto` (`negocio_id`,`sku`);