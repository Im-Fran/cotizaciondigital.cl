# Política de seguridad

## Versiones soportadas

CotizacionDigital es una aplicación web: solo se corrige la versión desplegada (la rama `dev` y, desde ahí, `prod`).

## Cómo reportar una vulnerabilidad

**No abras un issue público.** Repórtala en privado:
[reportar una vulnerabilidad](https://github.com/Im-Fran/cotizaciondigital.cl/security/advisories/new).

Incluye qué encontraste, qué podría lograr un atacante, los pasos para reproducirlo y la versión que muestra el pie de la app.

Haz las pruebas en tu copia local, con datos ficticios. No accedas a datos de otros negocios, no degrades el servicio y danos un plazo razonable para corregir antes de divulgar.

## Alcance

En alcance, por ejemplo: acceder a datos de otro negocio, saltarse roles o la sesión, adivinar o reutilizar enlaces públicos de cotizaciones, alterar montos o folios, XSS (incluido en logos subidos) y envío abusivo de correos.

Fuera de alcance: fallas de Cloudflare o del proveedor de inicio de sesión, ataques de volumen e ingeniería social.
