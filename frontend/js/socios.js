// ============================================================
// socios.js — LISTA, ALTA, EDICIÓN Y BAJA DE SOCIOS
// Cada acción que guarda datos termina con un mensaje verde
// ("Se guardó correctamente") y vuelve a pedir la lista a la API,
// así lo que se ve en pantalla es lo que quedó en la base de datos.
// ============================================================
// Si el rol no puede usar esta pantalla, armarPagina lo manda a inicio.html.
const pantallaPermitida = armarPagina("socios.html");

const vistaLista = document.getElementById("vista-lista");
const vistaFormulario = document.getElementById("vista-formulario");
const formulario = document.getElementById("formulario");
const buscador = document.getElementById("buscador");

let paginaActual = 1;
let socioEditando = null; // null = se está agregando uno nuevo

// ---------- Cargar y dibujar la lista ----------
async function cargarLista(pagina) {
  paginaActual = pagina || 1;
  const lista = document.getElementById("lista");
  try {
    const texto = encodeURIComponent(buscador.value.trim());
    const datos = await llamarApi("/socios/?page=" + paginaActual + "&search=" + texto);
    lista.textContent = "";

    if (datos.results.length === 0) {
      const hayBusqueda = buscador.value.trim() !== "";
      lista.appendChild(crear("div", hayBusqueda
        ? "No se encontró ningún socio con ese dato. Prueba con otro nombre o RUT."
        : "Aún no hay socios. Pulsa «Agregar socio».", "vacio"));
    }
    datos.results.forEach((socio) => lista.appendChild(dibujarSocio(socio)));
    armarPaginacion(document.getElementById("paginacion"), datos, paginaActual, cargarLista);
  } catch (error) {
    mostrarMensaje(error.message, "error");
  }
}

function dibujarSocio(socio) {
  const fila = crear("div", null, "fila");
  const datos = crear("div", null, "datos");
  const nombre = crear("strong", socio.nombre_completo + " ");
  nombre.appendChild(crear("span", socio.activo ? "Activo" : "De baja", socio.activo ? "etiqueta" : "etiqueta etiqueta-baja"));
  datos.append(
    nombre,
    crear("div", "RUT: " + socio.rut + " · Usuario: " + socio.username),
    crear("div", "Teléfono: " + (socio.telefono || "sin teléfono"))
  );

  const acciones = crear("div", null, "acciones");
  const editar = crear("button", "Editar", "boton boton-claro");
  editar.type = "button";
  editar.addEventListener("click", () => abrirFormulario(socio));
  acciones.appendChild(editar);

  if (socio.activo) {
    const baja = crear("button", "Dar de baja", "boton boton-peligro");
    baja.type = "button";
    baja.addEventListener("click", () => darDeBaja(socio).catch(mostrarErrorInesperado));
    acciones.appendChild(baja);
  }
  fila.append(datos, acciones);
  return fila;
}

// ---------- Dar de baja (la persona no se borra: queda inactiva) ----------
async function darDeBaja(socio) {
  if (!confirm("¿Dar de baja a " + socio.nombre_completo + "? Ya no podrá iniciar sesión, pero su historial se conserva.")) {
    return;
  }
  ocultarMensaje();
  try {
    await llamarApi("/socios/" + socio.id + "/dar-de-baja/", { metodo: "POST" });
    mostrarMensaje("Se guardó correctamente: " + socio.nombre_completo + " quedó de baja.", "exito");
    await cargarLista(paginaActual);
  } catch (error) {
    mostrarMensaje(error.message, "error");
  }
}

// ---------- Formulario (agregar / editar) ----------
function abrirFormulario(socio) {
  socioEditando = socio || null;
  formulario.reset();
  limpiarErrores(formulario);
  ocultarMensaje();

  const editando = socioEditando !== null;
  document.getElementById("titulo-formulario").textContent = editando
    ? "Editar a " + socio.nombre_completo
    : "Agregar socio";
  // Al editar solo se cambian teléfono y contacto: se ocultan los datos de la cuenta.
  document.getElementById("campos-cuenta").hidden = editando;
  if (editando) {
    formulario.telefono.value = socio.telefono || "";
    formulario.contacto_emergencia_nombre.value = socio.contacto_emergencia_nombre || "";
    formulario.contacto_emergencia_telefono.value = socio.contacto_emergencia_telefono || "";
  }
  vistaLista.hidden = true;
  vistaFormulario.hidden = false;
  (editando ? formulario.telefono : formulario.first_name).focus();
}

function cerrarFormulario() {
  vistaFormulario.hidden = true;
  vistaLista.hidden = false;
}

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  limpiarErrores(formulario);
  ocultarMensaje();
  const boton = document.getElementById("boton-guardar");
  boton.disabled = true;

  const editando = socioEditando !== null;
  const campos = ["telefono", "contacto_emergencia_nombre", "contacto_emergencia_telefono"];
  if (!editando) {
    campos.push("first_name", "last_name", "rut", "email", "username", "password");
  }
  const cuerpo = {};
  campos.forEach((c) => { cuerpo[c] = formulario.elements[c].value.trim(); });

  try {
    await llamarApi(editando ? "/socios/" + socioEditando.id + "/" : "/socios/", {
      metodo: editando ? "PATCH" : "POST",
      cuerpo: cuerpo,
    });
    cerrarFormulario();
    mostrarMensaje("Se guardó correctamente.", "exito");
    await cargarLista(editando ? paginaActual : 1);
  } catch (error) {
    mostrarMensaje(error.message, "error");
    mostrarErroresDeCampos(formulario, error);
  } finally {
    boton.disabled = false;
  }
});

document.getElementById("boton-agregar").addEventListener("click", () => abrirFormulario(null));
document.getElementById("boton-cancelar").addEventListener("click", () => { ocultarMensaje(); cerrarFormulario(); });
document.getElementById("boton-buscar").addEventListener("click", () => cargarLista(1).catch(mostrarErrorInesperado));
buscador.addEventListener("keydown", (e) => { if (e.key === "Enter") cargarLista(1).catch(mostrarErrorInesperado); });

if (pantallaPermitida) {
  cargarLista(1).catch(mostrarErrorInesperado);
}
