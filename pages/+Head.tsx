// https://vike.dev/Head
// `?no-inline` no es decorativo: sin él Vite emite los íconos pequeños como `data:` y iOS ignora un
// apple-touch-icon que no sea una URL real.
export function Head() {
  return (
    <>
      <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      <link rel="icon" type="image/png" sizes="32x32" href="/icono-32.png" />
      <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
      <meta name="theme-color" content="#ff6a13" />
      <meta name="app-version" content={`${__APP_VERSION__} (${__APP_COMMIT__})`} />
    </>
  );
}
