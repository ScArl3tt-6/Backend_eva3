// ============================================================
// inicio.js — PÁGINA DE INICIO
// Dibuja el menú y saluda por el nombre. Está en un archivo
// aparte (y no dentro del HTML) porque la política de seguridad
// del Nginx (CSP) no permite scripts escritos dentro de la página.
// ============================================================
armarPagina("inicio.html");

const nombre = nombreDelUsuario();
if (nombre) {
  document.getElementById("saludo").textContent = "Hola, " + nombre;
}
