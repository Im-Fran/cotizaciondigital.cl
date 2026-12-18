CREATE TABLE `limite_peticion` (
	`clave` text NOT NULL,
	`ventana` integer NOT NULL,
	`cuenta` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `limite_peticion_clave_ventana` ON `limite_peticion` (`clave`,`ventana`);--> statement-breakpoint
ALTER TABLE `cotizacion` ADD `token_publico` text;--> statement-breakpoint
ALTER TABLE `cotizacion` ADD `respuesta_nombre` text;--> statement-breakpoint
ALTER TABLE `cotizacion` ADD `respuesta_oc` text;--> statement-breakpoint
ALTER TABLE `cotizacion` ADD `rechazo_motivo` text;--> statement-breakpoint
ALTER TABLE `cotizacion` ADD `rechazo_comentario` text;--> statement-breakpoint
ALTER TABLE `cotizacion` ADD `respuesta_ip` text;--> statement-breakpoint
ALTER TABLE `cotizacion` ADD `respuesta_ua` text;--> statement-breakpoint
CREATE UNIQUE INDEX `cotizacion_token_publico` ON `cotizacion` (`token_publico`);