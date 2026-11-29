// ============================================================
// pagos.js — LISTA DE PAGOS, REGISTRAR PAGO Y VER COMPROBANTE
// El comprobante se sube como archivo (multipart) y se guarda en
// un bucket S3 privado. "Ver comprobante" pide a la API una URL
// prefirmada que dura solo 5 minutos.
// ============================================================
// Si el rol no puede usar esta pantalla, armarPagina lo manda a inicio.html.
const pantallaPermitida = armarPagina("pagos.html");

const vistaLista = document.getElementById("vista-lista");
const vistaFormulario = document.getElementById("vista-formulario");
const formulario = document.getElementById("formulario");
const TAMANO_MAXIMO = 5 * 1024 * 1024; // 5 MB, igual que en el servidor

let paginaActual = 1;
let planes = []; // se usan para completar el monto solo

function pesos(numero) {
  return "$" + Number(numero).toLocaleString("es-CL");
}

// ---------- Cargar y dibujar la lista ----------
async function cargarLista(pagina) {
  paginaActual = pagina || 1;
  const lista = document.getElementById("lista");
  try {
    const datos = await llamarApi("/pagos/?page=" + paginaActual);
    lista.textContent = "";
    if (datos.results.length === 0) {
      lista.appendChild(crear("div", "Aún no hay pagos. Pulsa «Registrar pago».", "vacio"));
    }
    datos.results.forEach((pago) => lista.appendChild(dibujarPago(pago)));
    armarPaginacion(document.getElementById("paginacion"), datos, paginaActual, cargarLista);
  } catch (error) {
    mostrarMensaje(error.message, "error");
  }
}

function dibujarPago(pago) {
  const fila = crear("div", null, "fila");
  const datos = crear("div", null, "datos");
  datos.append(
    crear("strong", pago.socio_nombre + " · " + pesos(pago.monto)),
    crear("div", pago.plan_nombre + " · " + pago.metodo.toLowerCase() + " · " + pago.fecha),
    crear("div", "Comprobante N.º " + pago.comprobante)
  );
  fila.appendChild(datos);

  const acciones = crear("div", null, "acciones");
  if (pago.comprobante_archivo_url) {
    const ver = crear("button", "Ver comprobante", "boton boton-claro");
    ver.type = "button";
    ver.addEventListener("click", () => verComprobante(pago.id).catch(mostrarErrorInesperado));
    acciones.appendChild(ver);
  } else {
    acciones.appendChild(crear("span", "Sin archivo adjunto", "ayuda"));
  }
  fila.appendChild(acciones);
  return fila;
}

// Pide una URL nueva (la de la lista pudo vencer) y la abre en otra pestaña.
async function verComprobante(id) {
  ocultarMensaje();
  const ventana = window.open("about:blank", "_blank"); // se abre ya, para que no la bloquee el navegador
  try {
    const pago = await llamarApi("/pagos/" + id + "/");
    if (!pago.comprobante_archivo_url) {
      if (ventana) ventana.close();
      mostrarMensaje("Este pago no tiene archivo adjunto.", "error");
      return;
    }
    if (ventana) {
      ventana.location.href = pago.comprobante_archivo_url;
    } else {
      mostrarMensaje("El navegador bloqueó la ventana nueva. Permite las ventanas emergentes e inténtalo otra vez.", "error");
    }
  } catch (error) {
    if (ventana) ventana.close();
    mostrarMensaje(error.message, "error");
  }
}

// ---------- Formulario de registro ----------
function llenarLista(select, filas, textoDe) {
  select.textContent = "";
  filas.forEach((fila) => {
    const opcion = document.createElement("option");
    opcion.value = fila.id;
    opcion.textContent = textoDe(fila);
    select.appendChild(opcion);
  });
}

async function abrirFormulario() {
  ocultarMensaje();
  limpiarErrores(formulario);
  formulario.reset();
  try {
    // Dos solicitudes en total (el API Gateway limita las solicitudes por segundo).
    const socios = await llamarApi("/socios/?page_size=100");
    const resultadoPlanes = await llamarApi("/planes/?page_size=100");

    const activos = socios.results.filter((s) => s.activo);
    planes = resultadoPlanes.results.filter((p) => p.activo);

    if (activos.length === 0) {
      mostrarMensaje("Primero agrega un socio en la sección «Socios».", "error");
      return;
    }
    llenarLista(formulario.socio, activos, (s) => s.nombre_completo + " (" + s.rut + ")");
    llenarLista(formulario.plan, planes, (p) => p.nombre + " — " + pesos(p.precio));
    completarMonto();
    vistaLista.hidden = true;
    vistaFormulario.hidden = false;
    formulario.socio.focus();
  } catch (error) {
    mostrarMensaje(error.message, "error");
  }
}

function completarMonto() {
  const plan = planes.find((p) => String(p.id) === formulario.plan.value);
  formulario.monto.value = plan ? plan.precio : "";
}

function cerrarFormulario() {
  vistaFormulario.hidden = true;
  vistaLista.hidden = false;
}

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  limpiarErrores(formulario);
  ocultarMensaje();

  // Revisión rápida del archivo antes de enviarlo.
  const archivo = formulario.comprobante_archivo.files[0];
  if (archivo) {
    const extensionOk = /\.(pdf|jpe?g|png)$/i.test(archivo.name);
    if (!extensionOk || archivo.size > TAMANO_MAXIMO) {
      mostrarErroresDeCampos(formulario, {
        campos: { comprobante_archivo: !extensionOk ? "Solo se aceptan archivos PDF, JPG o PNG." : "El archivo es muy pesado: el máximo es 5 MB." },
      });
      mostrarMensaje("Revisa los campos marcados en rojo.", "error");
      return;
    }
  }

  const datos = new FormData();
  datos.append("socio", formulario.socio.value);
  datos.append("plan", formulario.plan.value);
  datos.append("monto", formulario.monto.value);
  datos.append("metodo", formulario.metodo.value);
  if (archivo) datos.append("comprobante_archivo", archivo);

  const boton = document.getElementById("boton-guardar");
  boton.disabled = true;
  try {
    await llamarApi("/pagos/", { metodo: "POST", cuerpo: datos });
    cerrarFormulario();
    mostrarMensaje("Se guardó correctamente: el pago quedó registrado.", "exito");
    await cargarLista(1);
  } catch (error) {
    mostrarMensaje(error.message, "error");
    mostrarErroresDeCampos(formulario, error);
  } finally {
    boton.disabled = false;
  }
});

formulario.plan.addEventListener("change", completarMonto);
document.getElementById("boton-registrar").addEventListener("click", () => abrirFormulario().catch(mostrarErrorInesperado));
document.getElementById("boton-cancelar").addEventListener("click", () => { ocultarMensaje(); cerrarFormulario(); });

if (pantallaPermitida) {
  cargarLista(1).catch(mostrarErrorInesperado);
}
