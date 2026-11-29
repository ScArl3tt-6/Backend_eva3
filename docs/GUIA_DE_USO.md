# Guía de uso y guion de demostración (10 pasos)

Para la evaluación EVA 4. Lenguaje simple: cada paso dice **qué hacer** y **qué se debe ver**.

## Usuarios de demostración

Los crea el comando `python manage.py seed_data` (ver `core/management/commands/seed_data.py`):

| Usuario | Contraseña | Para qué sirve |
|---|---|---|
| `admin` | `Admin.2026` | Administrador: puede todo. |
| `recepcion1` | `Recepcion.2026` | Recepción: crea socios y registra pagos. |
| `instructor1`, `instructor2` | `Instructor.2026` | Instructores: solo ven sus clases. |
| `socio1` … `socio8` | `Socio.2026` | Socios. Solo ven sus propios datos. |

Para esta demostración use **`recepcion1`** (o `admin`).

## Qué ve y qué puede hacer cada rol (frontend)

Cada rol ve en el menú y en el inicio **solo** sus pantallas. Si escribe a mano la dirección de otra pantalla, vuelve al inicio. Lo que se ve siempre funciona: el servidor (la API) es quien manda y responde «No tienes permiso» (403) si alguien lo intenta por otro camino.

| Rol | Pantallas | Qué puede hacer |
|---|---|---|
| Administrador | Socios, Pagos, Clases | Todo: crear y editar socios, registrar pagos, **crear, editar y cancelar clases**. |
| Recepción | Socios, Pagos, Clases | Socios y pagos. En Clases **solo ve** el horario (sin botones de crear, editar ni cancelar). |
| Instructor | Clases | Ve sus propias clases y horarios. No ve Socios ni Pagos. |
| Socio | Clases | Ve el horario, **reserva** un cupo y cancela **sus** reservas. No ve la lista de socios. |

Reglas del servidor que respaldan la tabla: `ClaseViewSet` (crear/editar/cancelar solo administrador), `PagoViewSet` y `SocioViewSet` (administración y recepción), `ReservaViewSet` (el socio solo ve y cancela las suyas).

## Los 10 pasos

**1. Abrir el sitio.** Entre a `http://<IP del frontend>/`. Se ve «Iniciar sesión».

**2. Iniciar sesión.** Escriba `recepcion1` y su contraseña, pulse **Entrar**. Se ve «Hola, Rosa Díaz» y dos tarjetas: **Socios** y **Pagos**.
*Qué explicar:* el navegador pidió un token (JWT) al API Gateway y lo guardó mientras la pestaña esté abierta.

**3. Ver los socios.** Pulse la tarjeta **Socios**. Aparece la lista con los 8 socios de demostración. Escriba «Ana» en el buscador y pulse **Buscar**: queda solo un resultado.

**4. Crear un socio.** Pulse **Agregar socio** y complete: nombre, apellido, RUT (por ejemplo `11111111-1`), correo, usuario y contraseña. Pulse **Guardar**.
*Se debe ver:* el mensaje verde «Se guardó correctamente.» y el socio nuevo en la lista.

**5. Probar un error a propósito.** Pulse **Agregar socio** y deje todo vacío; pulse **Guardar**. Los campos se marcan en rojo con su error. Pulse **Cancelar**.

**6. Editar el socio.** En el socio nuevo pulse **Editar**, cambie el teléfono y pulse **Guardar**. Se ve «Se guardó correctamente.» y el teléfono nuevo en la lista.

**7. Registrar un pago con comprobante.** Entre a **Pagos** → **Registrar pago**. Elija el socio nuevo y un plan (el monto se completa solo). Elija el método, adjunte un PDF o una imagen (hasta 5 MB) y pulse **Guardar**.
*Se debe ver:* «Se guardó correctamente: el pago quedó registrado.» y el pago arriba de la lista.

**8. Ver el comprobante.** En ese pago pulse **Ver comprobante**: se abre el archivo en otra pestaña.
*Qué explicar:* el archivo está en un bucket S3 **privado**; la dirección es temporal (5 minutos) y sin claves en el código.

**9. Comprobar en la base de datos (RDS).** En la EC2 del backend, con la contraseña de RDS a mano:

```bash
psql "host=fitlife-db.cyhvbyygpbzl.us-east-1.rds.amazonaws.com port=5432 dbname=fitlife_db user=<usuario RDS> sslmode=require"
```

Ya dentro de `psql`, ejecute:

```sql
-- Los últimos 3 socios (debe aparecer el que creó, con el teléfono editado)
SELECT id, rut, telefono, creado_en FROM socios_socio ORDER BY id DESC LIMIT 3;

-- Los últimos 3 pagos (debe aparecer el pago, con la ruta del archivo en S3)
SELECT id, socio_id, plan_id, monto, metodo, comprobante, comprobante_archivo
FROM membresias_pago ORDER BY id DESC LIMIT 3;

-- La membresía que se activó con ese pago
SELECT id, socio_id, plan_id, estado, fecha_inicio, fecha_fin
FROM membresias_membresia ORDER BY id DESC LIMIT 3;

-- Cómo se guarda la contraseña: NO es texto plano
SELECT username, left(password, 40) AS inicio_del_hash FROM usuarios_usuario WHERE username = 'recepcion1';
```

*Se debe ver:* lo mismo que se hizo en la pantalla → quedó guardado en RDS. El hash empieza con `pbkdf2_sha256$`.
Para mostrarlo explicado: `python manage.py mostrar_hash recepcion1`.

**10. Dar de baja y cerrar sesión.** En **Socios**, en el socio nuevo pulse **Dar de baja** y confirme: queda con la etiqueta «De baja» (la persona no se borra, solo se desactiva). Luego pulse **Cerrar sesión**: vuelve a «Iniciar sesión».
Para comprobarlo en RDS: `SELECT id, username, is_active FROM usuarios_usuario ORDER BY id DESC LIMIT 3;` → `is_active` en `f`.

## Preguntas que pueden hacer (y la respuesta corta)

- **¿Dónde está la contraseña?** No está. Se guarda un hash PBKDF2-SHA256 con salt (`manage.py mostrar_hash`).
- **¿Por qué el frontend no llama directo al backend?** Todo pasa por el API Gateway, que limita las solicitudes (2 por segundo) y es el punto de entrada único.
- **¿Cómo se protegen los comprobantes?** Bucket privado, cifrado, con versionado, URL prefirmada de 5 minutos y rol de IAM (sin claves).
- **¿Y si el token expira?** La pantalla avisa «Tu sesión terminó, inicia sesión otra vez.» (el token dura 30 minutos).
- **¿Qué pasa con 3 clics muy seguidos?** El API Gateway responde 429 y la pantalla dice «Estás haciendo demasiadas solicitudes, espera unos segundos.»

## Probar el frontend en su computador

1. En `.env`: `CORS_ALLOWED_ORIGINS=http://localhost:5500`
2. En `frontend/config.js` deje temporalmente `API_BASE = "http://127.0.0.1:8000/api"` (no lo suba a Git así).
3. Terminal 1: `python manage.py runserver`
4. Terminal 2: `cd frontend` y luego `python -m http.server 5500`
5. Abra `http://localhost:5500/`.
