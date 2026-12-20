// Versión y commit en el <html> para depurar errores desde el HTML (la misma versión va en
// <meta name="app-version"> y en la cabecera X-App-Version). Archivo aparte: Vike lo exige para
// valores que se calculan al renderizar.
export function htmlAttributes() {
  return { "data-app-version": __APP_VERSION__, "data-app-commit": __APP_COMMIT__ };
}
