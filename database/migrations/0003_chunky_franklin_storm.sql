CREATE TABLE `cotizacion` (
	`id` text PRIMARY KEY NOT NULL,
	`negocio_id` text NOT NULL,
	`folio` integer NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`codigo` text NOT NULL,
	`reemplazada_por_id` text,
	`contacto_id` text,
	`estado` text DEFAULT 'borrador' NOT NULL,
	`validez_dias` integer DEFAULT 15 NOT NULL,
	`valida_hasta` integer,
	`moneda` text DEFAULT 'CLP' NOT NULL,
	`valor_conversion` real,
	`descuento_pct` integer DEFAULT 0 NOT NULL,
	`impuesto_modo` text DEFAULT 'iva_sobre_neto' NOT NULL,
	`neto` integer DEFAULT 0 NOT NULL,
	`descuento` integer DEFAULT 0 NOT NULL,
	`iva` integer DEFAULT 0 NOT NULL,
	`total` integer DEFAULT 0 NOT NULL,
	`condiciones` text,
	`notas` text,
	`enviada_en` integer,
	`respondida_en` integer,
	`creada_por` text NOT NULL,
	`creado_en` integer DEFAULT (unixepoch()) NOT NULL,
	`actualizado_en` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`negocio_id`) REFERENCES `negocio`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contacto_id`) REFERENCES `contacto`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`creada_por`) REFERENCES `usuario`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cotizacion_negocio_folio_version` ON `cotizacion` (`negocio_id`,`folio`,`version`);--> statement-breakpoint
CREATE UNIQUE INDEX `cotizacion_negocio_codigo` ON `cotizacion` (`negocio_id`,`codigo`);--> statement-breakpoint
CREATE INDEX `cotizacion_negocio_estado` ON `cotizacion` (`negocio_id`,`estado`);--> statement-breakpoint
CREATE INDEX `cotizacion_negocio_creado` ON `cotizacion` (`negocio_id`,`creado_en`);--> statement-breakpoint
CREATE INDEX `cotizacion_contacto` ON `cotizacion` (`contacto_id`);--> statement-breakpoint
CREATE TABLE `cotizacion_linea` (
	`id` text PRIMARY KEY NOT NULL,
	`cotizacion_id` text NOT NULL,
	`producto_id` text,
	`nombre` text NOT NULL,
	`unidad` text NOT NULL,
	`cantidad` integer NOT NULL,
	`precio_neto` integer NOT NULL,
	`orden` integer NOT NULL,
	FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizacion`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `cotizacion_linea_cotizacion` ON `cotizacion_linea` (`cotizacion_id`);--> statement-breakpoint
CREATE INDEX `cotizacion_linea_producto` ON `cotizacion_linea` (`producto_id`);--> statement-breakpoint
CREATE TABLE `evento_cotizacion` (
	`id` text PRIMARY KEY NOT NULL,
	`cotizacion_id` text NOT NULL,
	`tipo` text NOT NULL,
	`datos` text,
	`en` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizacion`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `evento_cotizacion_cotizacion` ON `evento_cotizacion` (`cotizacion_id`);