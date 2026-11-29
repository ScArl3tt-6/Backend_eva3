// ============================================================
// clases.js — HORARIO DE CLASES
// Todos los roles ven el horario. Según el rol, además:
//   ADMINISTRADOR: crear, editar y cancelar clases.
//   SOCIO:         reservar un cupo y cancelar sus reservas.
//   RECEPCION e INSTRUCTOR: solo ver (el instructor ve sus clases:
//   el servidor ya filtra la lista).
// Los botones que el rol no puede usar ni se dibujan; igual, el
// servidor responde 403 si alguien lo intenta por otro camino.
// ============================================================
const pantallaPermitida = armarPagina("clases.html");
const rol = rolDelUsuario();
const esAdmin = rol === "ADMINISTRADOR";
const esSocio = rol === "SOCIO";

const vistaLista = document.getElementById("vista-lista");
const vistaFormulario = document.getElementById("vista-formulario");
const formulario = document.getElementById("formulario");

let paginaActual = 1;
let claseEditando = null; // null = se está creando una clase nueva

// ---------- Fechas ----------
// La API entrega las fechas como "30-11-2026 10:00".
function leerFecha(texto) {
  const [dia, hora] = texto.split(" ");
  const [d, m, a] = dia.split("-").map(Number);
  const [h, min] = hora.split(":").map(Number);
  return new Date(a, m - 1, d, h, min);
}

// "30-11-2026 10:00" -> "2026-11-30T10:00" (formato del campo de fecha y hora).
function aCampoFecha(texto) {
  const [dia, hora] = texto.split(" ");
  const [d, m, a] = dia.split("-");
  return a + "-" + m + "-" + d + "T" + hora;
}

function diaEnPalabras(texto) {
  const nombre = leerFecha(texto).toLocaleDateString("es-CL", { weekday: "long" });
  return nombre.charAt(0).toUpperCase() + nombre.slice(1) + " " + texto.split(" ")[0];
}

// ---------- Cargar el horario ----------
async function cargarTodo(pagina) {
  paginaActual = pagina || 1;
  const lista = document.getElementById("lista");

  // Solo clases que no hayan terminado hace más de 3 horas.
  const desde = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
  const datos = await llamarApi("/clases/?page=" + paginaActual + "&inicio__gte=" + encodeURIComponent(desde));

  // El socio también necesita sus reservas para saber qué clases ya reservó.
  let reservas = [];
  if (esSocio) {
    const respuesta = await llamarApi("/reservas/?page_size=100");
    reservas = respuesta.results.filter((r) => r.estado === "CONFIRMADA" || r.estado === "EN_ESPERA");
  }
  const reservasPorClase = {};
  reservas.forEach((r) => { reservasPorClase[r.clase] = r; });

  lista.textContent = "";
  if (datos.results.length === 0) {
    lista.appendChild(crear("div", esAdmin
      ? "Aún no hay clases. Pulsa «Crear clase»."
      : "Aún no hay clases en el horario.", "vacio"));
  }
  datos.results.forEach((clase) => lista.appendChild(dibujarClase(clase, reservasPorClase[clase.id])));
  armarPaginacion(document.getElementById("paginacion"), datos, paginaActual, cargarTodo);

  if (esSocio) {
    dibujarReservas(reservas);
  }
}

function dibujarClase(clase, reserva) {
  const fila = crear("div", null, "fila");
  const datos = crear("div", null, "datos");

  const titulo = crear("strong", clase.tipo_nombre + " ");
  if (clase.estado === "CANCELADA") {
    titulo.appendChild(crear("span", "Cancelada", "etiqueta etiqueta-baja"));
  } else if (clase.estado === "EN_CURSO") {
    titulo.appendChild(crear("span", "En curso", "etiqueta"));
  } else if (clase.estado === "FINALIZADA") {
    titulo.appendChild(crear("span", "Finalizada", "etiqueta etiqueta-baja"));
  }
  datos.append(
    titulo,
    crear("div", diaEnPalabras(clase.inicio) + " · " + clase.inicio.split(" ")[1] + " a " + clase.fin.split(" ")[1]),
    crear("div", "Instructor: " + clase.instructor_nombre + " · Sala: " + clase.sala),
    crear("div", "Cupos: " + clase.cupos_confirmados + " de " + clase.cupo_maximo + " ocupados · En espera: " + clase.en_lista_de_espera)
  );
  fila.appendChild(datos);

  const acciones = crear("div", null, "acciones");
  if (esSocio && clase.estado === "PROGRAMADA") {
    if (reserva) {
      acciones.appendChild(crear("span", "Ya reservaste esta clase", "ayuda"));
    } else {
      const reservar = crear("button", "Reservar", "boton");
      reservar.type = "button";
      reservar.addEventListener("click", () => reservarClase(clase).catch(mostrarErrorInesperado));
      acciones.appendChild(reservar);
    }
  }
  if (esAdmin) {
    const editar = crear("button", "Editar", "boton boton-claro");
    editar.type = "button";
    editar.addEventListener("click", () => abrirFormulario(clase).catch(mostrarErrorInesperado));
    acciones.appendChild(editar);
    if (clase.estado !== "CANCELADA") {
      const cancelar = crear("button", "Cancelar clase", "boton boton-peligro");
      cancelar.type = "button";
      cancelar.addEventListener("click", () => cancelarClase(clase).catch(mostrarErrorInesperado));
      acciones.appendChild(cancelar);
    }
  }
  fila.appendChild(acciones);
  return fila;
}

// ---------- Socio: reservar y cancelar reserva ----------
function dibujarReservas(reservas) {
  document.getElementById("seccion-reservas").hidden = false;
  const contenedor = document.getElementById("lista-reservas");
  contenedor.textContent = "";
  if (reservas.length === 0) {
    contenedor.appendChild(crear("div", "Aún no tienes reservas. Pulsa «Reservar» en una clase.", "vacio"));
    return;
  }
  reservas.forEach((reserva) => {
    const fila = crear("div", null, "fila");
    const datos = crear("div", null, "datos");
    const estado = reserva.estado === "EN_ESPERA"
      ? "En lista de espera (puesto " + reserva.posicion_espera + ")"
      : "Cupo confirmado";
    datos.append(crear("strong", reserva.clase_info), crear("div", estado));
    const acciones = crear("div", null, "acciones");
    const cancelar = crear("button", "Cancelar reserva", "boton boton-peligro");
    cancelar.type = "button";
    cancelar.addEventListener("click", () => cancelarReserva(reserva).catch(mostrarErrorInesperado));
    acciones.appendChild(cancelar);
    fila.append(datos, acciones);
    contenedor.appendChild(fila);
  });
}

async function reservarClase(clase) {
  ocultarMensaje();
  try {
    await llamarApi("/reservas/", { metodo: "POST", cuerpo: { clase: clase.id } });
    mostrarMensaje("Se guardó correctamente: tu reserva quedó registrada.", "exito");
    await cargarTodo(paginaActual);
  } catch (error) {
    mostrarMensaje(error.message, "error");
  }
}

async function cancelarReserva(reserva) {
  if (!confirm("¿Cancelar tu reserva de «" + reserva.clase_info + "»?")) return;
  ocultarMensaje();
  try {
    await llamarApi("/reservas/" + reserva.id + "/cancelar/", { metodo: "POST" });
    mostrarMensaje("Se guardó correctamente: tu reserva fue cancelada.", "exito");
    await cargarTodo(paginaActual);
  } catch (error) {
    mostrarMensaje(error.message, "error");
  }
}

// ---------- Administrador: cancelar clase ----------
async function cancelarClase(clase) {
  if (!confirm("¿Cancelar la clase «" + clase.tipo_nombre + "»? Sus reservas también se cancelarán.")) return;
  ocultarMensaje();
  try {
    await llamarApi("/clases/" + clase.id + "/cancelar/", { metodo: "POST" });
    mostrarMensaje("Se guardó correctamente: la clase quedó cancelada.", "exito");
    await cargarTodo(paginaActual);
  } catch (error) {
    mostrarMensaje(error.message, "error");
  }
}

// ---------- Administrador: formulario de crear / editar ----------
function llenarOpciones(select, filas, textoDe) {
  select.textContent = "";
  filas.forEach((fila) => {
    const opcion = document.createElement("option");
    opcion.value = fila.id;
    opcion.textContent = textoDe(fila);
    select.appendChild(opcion);
  });
}

async function abrirFormulario(clase) {
  ocultarMensaje();
  limpiarErrores(formulario);
  formulario.reset();
  claseEditando = clase || null;

  try {
    // Dos solicitudes en total (el API Gateway limita las solicitudes por segundo).
    const tipos = await llamarApi("/tipos-clase/?page_size=100");
    const instructores = await llamarApi("/instructores/?page_size=100");
    if (tipos.results.length === 0 || instructores.results.length === 0) {
      mostrarMensaje("Para crear una clase se necesita al menos un tipo de clase y un instructor.", "error");
      return;
    }
    llenarOpciones(formulario.tipo, tipos.results, (t) => t.nombre);
    llenarOpciones(formulario.instructor, instructores.results, (i) => i.nombre_completo);
  } catch (error) {
    mostrarMensaje(error.message, "error");
    return;
  }

  document.getElementById("titulo-formulario").textContent = claseEditando
    ? "Editar clase de " + claseEditando.tipo_nombre
    : "Crear clase";
  if (claseEditando) {
    formulario.tipo.value = claseEditando.tipo;
    formulario.instructor.value = claseEditando.instructor;
    formulario.sala.value = claseEditando.sala;
    formulario.inicio.value = aCampoFecha(claseEditando.inicio);
    formulario.fin.value = aCampoFecha(claseEditando.fin);
    formulario.cupo_maximo.value = claseEditando.cupo_maximo;
  }
  vistaLista.hidden = true;
  vistaFormulario.hidden = false;
  formulario.tipo.focus();
}

function cerrarFormulario() {
  vistaFormulario.hidden = true;
  vistaLista.hidden = false;
}

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  limpiarErrores(formulario);
  ocultarMensaje();

  // Revisión rápida antes de enviar: el término debe ser después del inicio.
  if (formulario.inicio.value && formulario.fin.value && formulario.fin.value <= formulario.inicio.value) {
    mostrarErroresDeCampos(formulario, { campos: { fin: "El término debe ser después del inicio." } });
    mostrarMensaje("Revisa los campos marcados en rojo.", "error");
    return;
  }

  const cuerpo = {
    tipo: formulario.tipo.value,
    instructor: formulario.instructor.value,
    sala: formulario.sala.value.trim(),
    inicio: formulario.inicio.value,
    fin: formulario.fin.value,
    cupo_maximo: formulario.cupo_maximo.value,
  };
  const boton = document.getElementById("boton-guardar");
  boton.disabled = true;
  try {
    await llamarApi(claseEditando ? "/clases/" + claseEditando.id + "/" : "/clases/", {
      metodo: claseEditando ? "PATCH" : "POST",
      cuerpo: cuerpo,
    });
    const eraEdicion = claseEditando !== null;
    cerrarFormulario();
    mostrarMensaje("Se guardó correctamente.", "exito");
    await cargarTodo(eraEdicion ? paginaActual : 1);
  } catch (error) {
    mostrarMensaje(error.message, "error");
    mostrarErroresDeCampos(formulario, error);
  } finally {
    boton.disabled = false;
  }
});

// ---------- Arranque ----------
if (esAdmin) {
  document.getElementById("barra-admin").hidden = false;
  document.getElementById("boton-crear").addEventListener("click", () => abrirFormulario(null).catch(mostrarErrorInesperado));
}
document.getElementById("boton-cancelar").addEventListener("click", () => { ocultarMensaje(); cerrarFormulario(); });

if (pantallaPermitida) {
  cargarTodo(1).catch(mostrarErrorInesperado);
}
