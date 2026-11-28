# Hallazgos del análisis estático de seguridad (SAST)

Alumna: Genesis Quezada Sanzana · Proyecto FitLife (EVA 4)

Herramientas usadas: `python manage.py check --deploy` (Django) y `bandit`
(instalado solo para este análisis; no está en `requirements.txt`).

```powershell
python manage.py check --deploy
bandit -r . -x ./venv,./.venv,./tests
```

## 1. `manage.py check --deploy`

Con el `.env` de **producción** (`DEBUG=False`, `DETRAS_DE_PROXY_HTTPS=True`)
quedan solo 2 avisos:

| Aviso | Qué dice | Decisión |
|---|---|---|
| `security.W005` | Falta `SECURE_HSTS_INCLUDE_SUBDOMAINS` | **No se corrige a propósito.** El dominio es un subdominio gratuito de DuckDNS (`duckdns.org`), compartido por miles de proyectos. Activarlo obligaría a usar HTTPS en subdominios que no son nuestros. Está explicado en `fitlife/settings.py`. |
| `security.W021` | Falta `SECURE_HSTS_PRELOAD` | **No se corrige a propósito.** La lista «preload» de los navegadores no se puede revertir rápido y el dominio no es propio. |

Con el `.env` de desarrollo aparecen además W004, W008, W012, W016 y W018:
son esperables en un equipo local (sin HTTPS, `DEBUG=True`) y desaparecen al
activar `DETRAS_DE_PROXY_HTTPS=True` y `DEBUG=False` en el servidor.

## 2. Bandit

Resultado: **25 hallazgos, todos de severidad baja** (0 medios, 0 altos).
Todos son de tipo B105/B106 («posible contraseña escrita en el código»).

| Dónde | Cantidad | Decisión |
|---|---|---|
| Archivos `tests.py` de las apps (contraseñas como `Clave.2026` para crear usuarios de prueba) | 21 | **No se corrige: falso positivo.** Son datos de prueba que existen solo en la base temporal de las pruebas; no son claves reales. (El `-x ./tests` pedido no las excluye porque los tests viven en `tests.py` de cada app, no en una carpeta `tests`.) |
| `core/management/commands/seed_data.py` (línea 280, un token UUID de ceros) | 1 | **No se corrige: falso positivo.** Es un código QR inválido a propósito, para probar un acceso denegado. Las contraseñas de demostración de ese archivo son las del documento `GUIA_DE_USO.md`: sirven solo para la demostración y se cambian en un sistema real. |
| `fitlife/settings.py` (línea 306, `"TOKEN_TYPE_CLAIM": "token_type"`) | 1 | **No se corrige: falso positivo.** Es el *nombre* de un campo del token JWT, no una contraseña. |
| Otros avisos B105/B106 en pruebas (`accesos`, `clases`, `membresias`, `socios`, `core`) | resto | Igual que el primer caso. |

Bandit **no** encontró uso de `eval`, `exec`, `pickle`, SQL armado con texto,
`subprocess` con `shell=True` ni algoritmos de hash débiles en el código de
producción. El hasher MD5 solo existe dentro del bloque de pruebas de
`settings.py` y no se usa en el servidor.

## 3. Otras decisiones de seguridad relevantes (revisión manual)

- **Sin claves de AWS en el código**: el acceso a S3 usa el rol de IAM de la EC2.
- **Archivos en S3**: bucket privado, URLs prefirmadas de 5 minutos, sin ACL públicas.
- **Subida de archivos**: solo PDF/JPG/PNG de hasta 5 MB (validado en el servidor).
- **Base de datos**: conexión cifrada con TLS (`DB_SSLMODE=require`).
- **Frontend**: los datos se escriben en pantalla con `textContent`, nunca con
  `innerHTML`, para evitar inyección de código (XSS).
- **Token JWT** guardado en `sessionStorage` (se borra al cerrar la pestaña).
  Riesgo conocido: un XSS podría leerlo; se mitiga con lo anterior.
