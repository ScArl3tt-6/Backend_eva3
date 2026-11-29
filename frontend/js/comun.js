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

// ============================================================
// ROLES: QUÉ PANTALLAS VE CADA PERSONA
// Único lugar donde se define. Con este mapa se arman el menú, las
// tarjetas del inicio y la protección de cada página.
// OJO: esto solo evita mostrar cosas que no sirven; quien manda de
// verdad es el servidor (la API responde 403 si el rol no puede).
// ============================================================
const PANTALLAS_POR_ROL = {
  ADMINISTRADOR: ["inicio.html", "socios.html", "pagos.html", "clases.html"],
  RECEPCION: ["inicio.html", "socios.html", "pagos.html", "clases.html"],
  INSTRUCTOR: ["inicio.html", "clases.html"],
  SOCIO: ["inicio.html", "clases.html"],
};

const NOMBRES_DE_ROL = {
  ADMINISTRADOR: "Administrador",
  RECEPCION: "Recepción",
  INSTRUCTOR: "Instructor",
  SOCIO: "Socio",
};

// Título de cada pantalla (para el menú y las tarjetas).
const TITULOS_DE_PANTALLA = {
  "inicio.html": "Inicio",
  "socios.html": "Socios",
  "pagos.html": "Pagos",
  "clases.html": "Clases",
};

// Frase corta de cada tarjeta del inicio. La de Clases cambia según el rol.
function descripcionDePantalla(pagina, rol) {
  if (pagina === "socios.html") return "Ver, agregar y editar a las personas del gimnasio.";
  if (pagina === "pagos.html") return "Registrar un pago y ver sus comprobantes.";
  if (pagina === "clases.html") {
    if (rol === "ADMINISTRADOR") return "Ver el horario y crear, editar o cancelar clases.";
    if (rol === "SOCIO") return "Ver el horario y reservar tu cupo.";
    if (rol === "INSTRUCTOR") return "Ver tus clases y sus horarios.";
    return "Ver el horario de clases.";
  }
  return "";
}

// Páginas que puede usar el rol de esta sesión.
function pantallasPermitidas() {
  return PANTALLAS_POR_ROL[rolDelUsuario()] || ["inicio.html"];
}

// Dibuja el menú y el pie. "activa" es la página actual.
// Si no hay sesión iniciada, vuelve al inicio de sesión; si el rol no
// puede usar esta página, lo manda a inicio.html.
function armarPagina(activa) {
  if (!obtenerToken()) {
    window.location.href = "index.html";
    return false;
  }
  const permitidas = pantallasPermitidas();
  if (!permitidas.includes(activa)) {
    document.querySelector("main").hidden = true; // no se muestra nada mientras redirige
    window.location.href = "inicio.html";
    return false;
  }

  const encabezado = document.getElementById("encabezado");
  const marca = crear("a", "FitLife", "marca");
  marca.href = "inicio.html";
  const menu = crear("nav", null, "menu");
  permitidas.forEach((enlace) => {
    const a = crear("a", TITULOS_DE_PANTALLA[enlace], enlace === activa ? "activo" : "");
    a.href = enlace;
    menu.appendChild(a);
  });
  const salir = crear("button", "Cerrar sesión", "boton boton-claro");
  salir.type = "button";
  salir.addEventListener("click", cerrarSesion);
  encabezado.append(marca, menu, salir);

  document.getElementById("pie").textContent = "FitLife · " + ALUMNO_NOMBRE;
  return true;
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

// Lee los datos que el servidor puso dentro del token (nombre y rol).
function datosDelToken() {
  try {
    const carga = obtenerToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(escape(atob(carga)));
    return JSON.parse(json);
  } catch (e) {
    return {};
  }
}

function nombreDelUsuario() {
  return datosDelToken().nombre_completo || "";
}

// Rol de la sesión: ADMINISTRADOR, RECEPCION, INSTRUCTOR o SOCIO.
function rolDelUsuario() {
  return datosDelToken().rol || "";
}
