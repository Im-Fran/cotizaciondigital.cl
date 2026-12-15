CREATE TABLE `miembro` (
	`id` text PRIMARY KEY NOT NULL,
	`negocio_id` text NOT NULL,
	`usuario_id` text,
	`roles` text NOT NULL,
	`estado` text DEFAULT 'activo' NOT NULL,
	`invitado_correo` text,
	FOREIGN KEY (`negocio_id`) REFERENCES `negocio`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuario`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `miembro_negocio_usuario` ON `miembro` (`negocio_id`,`usuario_id`);--> statement-breakpoint
CREATE TABLE `negocio` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`nombre` text NOT NULL,
	`rut` text NOT NULL,
	`razon_social` text,
	`giro` text,
	`direccion` text,
	`telefono` text,
	`correo_respuesta` text,
	`logo_tipo` text DEFAULT 'generado' NOT NULL,
	`logo_variante` integer DEFAULT 0 NOT NULL,
	`logo_r2_key` text,
	`siguiente_folio` integer DEFAULT 1 NOT NULL,
	`formato_folio` text DEFAULT 'N° ####-{Dia}{Mes}{Año}-????' NOT NULL,
	`validez_dias_def` integer DEFAULT 15 NOT NULL,
	`moneda_def` text DEFAULT 'CLP' NOT NULL,
	`impuesto_modo` text DEFAULT 'iva_sobre_neto' NOT NULL,
	`condiciones_def` text,
	`recordatorios_dias` text DEFAULT '[7,5,3,1]' NOT NULL,
	`firma_r2_key` text,
	`firma_nombre` text,
	`firma_cargo` text,
	`creado_en` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `negocio_slug_unique` ON `negocio` (`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `negocio_rut_unique` ON `negocio` (`rut`);--> statement-breakpoint
CREATE TABLE `usuario` (
	`id` text PRIMARY KEY NOT NULL,
	`sub_sso` text NOT NULL,
	`nombre` text NOT NULL,
	`correo` text NOT NULL,
	`avatar_url` text,
	`creado_en` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `usuario_sub_sso_unique` ON `usuario` (`sub_sso`);