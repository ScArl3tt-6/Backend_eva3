// ============================================================
// login.js — INICIAR SESIÓN
// Envía usuario y contraseña a /auth/token/, guarda el JWT en
// sessionStorage y pasa a la página de inicio.
// ============================================================
document.getElementById("pie").textContent = "FitLife · " + ALUMNO_NOMBRE;
document.getElementById("pie").className = "";

// Si ya hay sesión, no hace falta volver a entrar.
if (obtenerToken()) {
  window.location.href = "inicio.html";
}

// Aviso cuando la sesión terminó sola (venció el token).
if (new URLSearchParams(window.location.search).get("sesion") === "terminada") {
  mostrarMensaje("Tu sesión terminó, inicia sesión otra vez.", "error");
}

document.getElementById("formulario-login").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const formulario = evento.target;
  const boton = document.getElementById("boton-entrar");
  ocultarMensaje();

  const usuario = formulario.username.value.trim();
  const clave = formulario.password.value;
  if (!usuario || !clave) {
    mostrarMensaje("Escribe tu usuario y tu contraseña.", "error");
    return;
  }

  boton.disabled = true;
  try {
    const datos = await llamarApi("/auth/token/", {
      metodo: "POST",
      cuerpo: { username: usuario, password: clave },
      sinToken: true,
    });
    sessionStorage.setItem("token", datos.access);
    window.location.href = "inicio.html";
  } catch (error) {
    mostrarMensaje(error.message, "error");
    boton.disabled = false;
  }
});
