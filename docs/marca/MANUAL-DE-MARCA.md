# CotizacionDigital

Cotizaciones claras, enviadas y firmadas en minutos. CotizacionDigital es una web app gratuita para MiPymes chilenas: cada negocio arma su catálogo de productos y su lista de contactos, emite cotizaciones con su logo y su firma, y las sigue hasta que el cliente las acepta. Este kit es la referencia de marca y de interfaz para construirla.

## La idea de marca

Una cotización se cierra con una firma. El logo es esa firma: un trazo manuscrito, una pluma al lado que acaba de escribirlo y una barra donde se apoya, la línea de firma de cualquier documento. La lectura es "esto ya está acordado".

El tono visual es de fintech joven: mucho blanco, un solo color protagonista (naranjo), Manrope, una tipografía geométrica y firme y números tabulares. Se toma como referencia la sobriedad de Stripe, en cálido y sin degradados.

## Logo

El logo oficial es el **plumín**: una firma con lazos, un plumín de pluma fuente que la acaba de escribir y una barra naranja que hace de línea de firma. Las propuestas descartadas (A, pluma clásica, y C, trazo continuo) quedan en Recursos bajo Archivo, solo como referencia.

Piezas disponibles en Recursos → Logo: isotipo a color, isotipo monocromo en tinta, logo horizontal a color, logo horizontal en blanco e ícono de app.

- **Wordmark:** "Cotizacion" en `tinta` y "Digital" en `naranjo-500`, en Manrope ExtraBold (800) con tracking −2,5 %. Es una sola palabra, sin espacio. En texto corrido la marca se escribe _CotizacionDigital_; si va dentro de una frase, el producto se nombra _Cotización Digital_.
- **Colores:** firma en `tinta`, plumín y barra en `naranjo-500` sobre `blanco` o `superficie`. Sobre `naranjo-500`, todo va en `blanco` (es la versión del ícono de app).
- **Espacio libre:** alrededor del logo, al menos 3 veces la altura de la barra.
- **Tamaño mínimo:** 20 px de alto para el isotipo y 24 px para el logo horizontal. Bajo 20 px (por ejemplo, el favicon) se usa el ícono de app.
- **No:** pintar la firma de naranjo, poner el logo a color sobre fotos, rotarlo ni agregarle sombras o degradados.

## Color

Un naranjo protagonista sobre blanco cálido, más la tinta casi negra para el texto.

- `naranjo-500` es el naranjo de marca y se usa en superficies grandes: logo, ícono, gráficos y la barra de acento. **Nunca lleva texto blanco pequeño encima** (contraste 2,9:1); si un bloque naranjo necesita texto, éste va en `tinta`.
- `naranjo-700` es el color de acción: botones primarios con texto blanco (5,2:1), links y anillo de foco.
- `superficie` es el fondo de la app y `blanco` el de las tarjetas y la hoja de cotización. Esa diferencia mínima hace que el documento "flote".
- Estados de una cotización: **Borrador** en `tinta-suave` sobre `superficie`, **Enviada** en `naranjo-800` sobre `naranjo-50`, **Aceptada** en `exito` sobre `exito-suave`, **Vencida** en `aviso` sobre `aviso-suave` y **Anulada** en `peligro` sobre `peligro-suave`. Siempre llevan texto además del color.

## Tipografía

**Manrope** para todo: interfaz, titulares y wordmark. Es geométrica y semicondensada, con un tono fintech. Se incluye en cinco pesos (400 a 800, como archivos woff2): 400 para el texto, 500 para controles y énfasis suave, 600 para subtítulos, 700 para títulos y 800 solo para el display y el wordmark. Los montos y folios siempre van con `font-variant-numeric: tabular-nums`, para que las columnas de precios queden alineadas. Los montos se escriben en formato chileno: `$1.250.000`, punto de miles y sin decimales en CLP.

## Escritura

- Se trata de tú, cercano y directo: "Crea tu primera cotización", no "Cree su primera cotización".
- Los botones llevan verbos concretos: _Enviar cotización_, _Agregar producto_, _Duplicar_. No se usa "Aceptar" ni "OK".
- Los estados vacíos dicen qué hacer: "Aún no tienes contactos. Agrega uno para enviarle tu primera cotización."
- Palabras del dominio: _cotización_, _folio_, _validez_, _contacto_, _producto_, _negocio_. Se habla de _negocio_ hacia el usuario y de _empresa_ solo en datos legales (RUT, razón social).
- Sin modismos ni emojis en la interfaz.

## Forma y espacio

- Radios: `radius-md` (10 px) en botones y campos, `radius-lg` (16 px) en tarjetas y `radius-pill` en pestañas y avatares. La barra redondeada del logo es el motivo que se repite.
- Espaciado en pasos de 4 px. Las tarjetas usan `space-6` de relleno y las secciones van separadas por `space-8`.
- Profundidad: `sombra-tarjeta` sobre `superficie`, con bordes en `borde`. No se usan bordes de color a la izquierda en las tarjetas.

## Iconografía

Íconos de línea de 1,75 px con terminaciones redondeadas, como en el set Lucide, en `tinta` o `tinta-suave`. El naranjo se reserva para el ícono de la pestaña activa y las acciones primarias. El logo nunca se usa como ícono dentro de la interfaz.

## Logos automáticos de negocios

Cuando un negocio no sube su logo, se genera uno abstracto con una semilla (su RUT): una forma redondeada tomada de la escala de radios, con dos o tres bloques en tonos `naranjo-100` a `naranjo-700` y la inicial del negocio en `tinta` o `blanco` según el fondo. Así cada negocio tiene una marca propia que igual se ve parte de CotizacionDigital.

## Componentes

`components/bundle.css` define las clases base con prefijo `cd-`: `cd-btn` (variantes `--primario`, `--secundario`, `--fantasma` y `--peligro`), `cd-insignia` (`--borrador`, `--enviada`, `--aceptada`, `--vencida` y `--anulada`), `cd-campo` y `cd-tarjeta`. Solo dependen de los tokens.
