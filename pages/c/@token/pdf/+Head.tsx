// El PDF va sobre papel blanco, sin el fondo crema de la app (CSP permite estilos en línea).
export function Head() {
  return (
    <style>{`html,body{background:#fff !important}article{box-shadow:none !important}`}</style>
  );
}
