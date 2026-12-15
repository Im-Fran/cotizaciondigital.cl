CREATE TABLE `login_estado` (
	`state` text PRIMARY KEY NOT NULL,
	`code_verifier` text NOT NULL,
	`nonce` text NOT NULL,
	`volver_a` text,
	`expira_en` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sesion` (
	`id_hash` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`expira_en` integer NOT NULL,
	`creado_en` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuario`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `usuario` ADD `ultimo_negocio_id` text;