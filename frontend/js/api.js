// ============================================================
// api.js — UNA SOLA FUNCIÓN PARA HABLAR CON LA API
// llamarApi(ruta, opciones) agrega el token (JWT), envía la
// solicitud y, si algo sale mal, lanza un ErrorApi con un mensaje
// claro en español. Las pantallas solo muestran ese mensaje.
// ============================================================

// El token vive en sessionStorage: se borra al cerrar la pestaña.
function obtenerToken() {
  return sessionStorage.getItem("token");
}

// Error con mensaje listo para mostrar y, si hubo validación,
// los errores campo por campo en "campos" (por ejemplo {rut: "..."}).
class ErrorApi extends Error {
  constructor(mensaje, estado, campos) {
    super(mensaje);
    this.estado = estado;
    this.campos = campos || {};
  }
}

// Convierte el "detalle" de un error 400 en {campo: "mensaje"}.
function extraerCampos(detalle) {
  const campos = {};
  if (detalle && typeof detalle === "object" && !Array.isArray(detalle)) {
    for (const [campo, valor] of Object.entries(detalle)) {
      campos[campo] = Array.isArray(valor) ? valor.join(" ") : String(valor);
    }
  }
  return campos;
}

/**
 * Llama a la API.
 *   ruta:   por ejemplo "/socios/" (se le antepone API_BASE)
 *   opciones.metodo:   "GET" (por defecto), "POST", "PATCH"...
 *   opciones.cuerpo:   objeto (se envía como JSON) o FormData (archivos)
 *   opciones.sinToken: true solo para el inicio de sesión
 * Devuelve los datos ya convertidos desde JSON.
 */
async function llamarApi(ruta, opciones = {}) {
  const metodo = opciones.metodo || "GET";
  const cabeceras = { Accept: "application/json" };
  let cuerpo;

  if (!opciones.sinToken) {
    cabeceras.Authorization = "Bearer " + obtenerToken();
  }
  if (opciones.cuerpo instanceof FormData) {
    cuerpo = opciones.cuerpo; // el navegador pone el Content-Type correcto
  } else if (opciones.cuerpo) {
    cabeceras["Content-Type"] = "application/json";
    cuerpo = JSON.stringify(opciones.cuerpo);
  }

  let respuesta;
  try {
    respuesta = await fetch(API_BASE + ruta, { method: metodo, headers: cabeceras, body: cuerpo });
  } catch (e) {
    throw new ErrorApi("No se pudo conectar con el servidor. Revisa tu internet e inténtalo de nuevo.", 0);
  }

  // Respuesta sin contenido (por ejemplo, 204) o que no es JSON.
  let datos = null;
  try {
    datos = await respuesta.json();
  } catch (e) {
    datos = null;
  }

  if (respuesta.ok) {
    return datos;
  }

  // ---------- Mensajes claros según el código de error ----------
  if (respuesta.status === 401) {
    if (opciones.sinToken) {
      throw new ErrorApi("Usuario o contraseña incorrectos.", 401);
    }
    sessionStorage.clear();
    window.location.href = "index.html?sesion=terminada";
    throw new ErrorApi("Tu sesión terminó, inicia sesión otra vez.", 401);
  }
  if (respuesta.status === 403) {
    throw new ErrorApi("No tienes permiso para hacer esto.", 403);
  }
  if (respuesta.status === 429) {
    throw new ErrorApi("Estás haciendo demasiadas solicitudes, espera unos segundos.", 429);
  }
  if (respuesta.status === 400 && datos) {
    const campos = extraerCampos(datos.detalle);
    const mensaje = Object.keys(campos).length > 0
      ? "Revisa los campos marcados en rojo."
      : (datos.mensaje || "Los datos enviados no son válidos.");
    throw new ErrorApi(mensaje, 400, campos);
  }
  if (respuesta.status >= 500) {
    throw new ErrorApi("El servidor tuvo un problema. Inténtalo de nuevo en un momento.", respuesta.status);
  }
  throw new ErrorApi((datos && datos.mensaje) || "No se pudo completar la acción.", respuesta.status);
}
