// ============================================================
// inicio.js — PÁGINA DE INICIO
// Dibuja el menú, saluda por el nombre, dice cuál es el perfil y
// muestra solo las tarjetas que ese rol puede usar (ver
// PANTALLAS_POR_ROL en comun.js). Está en un archivo aparte porque
// la política de seguridad del Nginx (CSP) no permite scripts
// escritos dentro de la página.
// ============================================================
if (armarPagina("inicio.html")) {
  const nombre = nombreDelUsuario();
  const rol = rolDelUsuario();
  if (nombre) {
    document.getElementById("saludo").textContent = "Hola, " + nombre;
  }
  if (NOMBRES_DE_ROL[rol]) {
    document.getElementById("perfil").textContent = "Tu perfil: " + NOMBRES_DE_ROL[rol];
  }

  const contenedor = document.getElementById("tarjetas");
  pantallasPermitidas()
    .filter((pagina) => pagina !== "inicio.html")
    .forEach((pagina) => {
      const tarjeta = crear("a", null, "tarjeta-grande");
      tarjeta.href = pagina;
      tarjeta.append(crear("strong", TITULOS_DE_PANTALLA[pagina]), descripcionDePantalla(pagina, rol));
      contenedor.appendChild(tarjeta);
    });
}
