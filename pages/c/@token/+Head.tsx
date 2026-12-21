// La vista del cliente no se indexa y no manda el enlace (que lleva el token) como `Referer`.
export function Head() {
  return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      <meta name="referrer" content="no-referrer" />
    </>
  );
}
