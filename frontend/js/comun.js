// ============================================================
// comun.js — LO QUE SE REPITE EN TODAS LAS PÁGINAS
// Menú con "Cerrar sesión", pie de página con el nombre de la
// alumna y mensajes de éxito/error. Se escribe con textContent
// (nunca innerHTML) para que ningún dato pueda inyectar código.
// ============================================================

// Crea un elemento HTML con texto y clase opcionales.
function crear(etiqueta, texto, clase) {
  const nodo = document.createElement(etiqueta);
  if (texto !== undefined && texto !== null) nodo.textContent = texto;
  if (clase) nodo.className = clase;
  return nodo;
}

// Dibuja el menú y el pie. "activa" es la página actual.
// Si no hay sesión iniciada, vuelve al inicio de sesión.
function armarPagina(activa) {
  if (!obtenerToken()) {
    window.location.href = "index.html";
    return;
  }

  const encabezado = document.getElementById("encabezado");
  const marca = crear("a", "FitLife", "marca");
  marca.href = "inicio.html";
  const menu = crear("nav", null, "menu");
  [["inicio.html", "Inicio"], ["socios.html", "Socios"], ["pagos.html", "Pagos"]].forEach(([enlace, texto]) => {
    const a = crear("a", texto, enlace === activa ? "activo" : "");
    a.href = enlace;
    menu.appendChild(a);
  });
  const salir = crear("button", "Cerrar sesión", "boton boton-claro");
  salir.type = "button";
  salir.addEventListener("click", cerrarSesion);
  encabezado.append(marca, menu, salir);

  document.getElementById("pie").textContent = "FitLife · " + ALUMNO_NOMBRE;
}

function cerrarSesion() {
  sessionStorage.clear();
  window.location.href = "index.html";
}

// Muestra un mensaje bien visible arriba de la página.
//   tipo: "exito" (verde) o "error" (rojo)
function mostrarMensaje(texto, tipo) {
  const caja = document.getElementById("mensaje");
  caja.textContent = texto;
  caja.className = "mensaje " + (tipo === "exito" ? "mensaje-exito" : "mensaje-error");
  caja.hidden = false;
  caja.scrollIntoView({ behavior: "auto", block: "nearest" });
}

function ocultarMensaje() {
  const caja = document.getElementById("mensaje");
  caja.hidden = true;
}

// Para las llamadas asíncronas que no se esperan con await (por ejemplo un clic):
// si fallan, el error se muestra en pantalla en vez de perderse en silencio.
//   Uso: alguna_funcion_async().catch(mostrarErrorInesperado);
function mostrarErrorInesperado(error) {
  mostrarMensaje((error && error.message) || "Ocurrió un error inesperado. Inténtalo de nuevo.", "error");
}

// Limpia los errores marcados en un formulario.
function limpiarErrores(formulario) {
  formulario.querySelectorAll(".error-campo").forEach((n) => n.remove());
  formulario.querySelectorAll(".con-error").forEach((n) => n.classList.remove("con-error"));
}

// Escribe, bajo cada campo, el error que mandó la API.
function mostrarErroresDeCampos(formulario, error) {
  limpiarErrores(formulario);
  for (const [campo, mensaje] of Object.entries(error.campos || {})) {
    const entrada = formulario.elements[campo];
    if (!entrada) continue;
    entrada.classList.add("con-error");
    entrada.insertAdjacentElement("afterend", crear("div", mensaje, "error-campo"));
  }
}

// Texto de la página siguiente/anterior de una lista paginada.
function armarPaginacion(contenedor, datos, paginaActual, alCambiar) {
  contenedor.textContent = "";
  if (!datos.previous && !datos.next) return;
  const anterior = crear("button", "Anterior", "boton boton-claro");
  anterior.type = "button";
  anterior.disabled = !datos.previous;
  anterior.addEventListener("click", () => Promise.resolve(alCambiar(paginaActual - 1)).catch(mostrarErrorInesperado));
  const siguiente = crear("button", "Siguiente", "boton boton-claro");
  siguiente.type = "button";
  siguiente.disabled = !datos.next;
  siguiente.addEventListener("click", () => Promise.resolve(alCambiar(paginaActual + 1)).catch(mostrarErrorInesperado));
  contenedor.append(anterior, crear("span", "Página " + paginaActual), siguiente);
}

// Lee el nombre del usuario desde el token (solo para saludar).
function nombreDelUsuario() {
  try {
    const carga = obtenerToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(escape(atob(carga)));
    return JSON.parse(json).nombre_completo || "";
  } catch (e) {
    return "";
  }
}
